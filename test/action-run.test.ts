// Runs the action's real shell step under bash with stand-in `npx` and `gh` commands that record their calls.
// Security audit regressions PR-01 and PR-03 (docs/security-audit.md). Each test failed before its fix.
import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

const ACTION = readFileSync('action.yml', 'utf8');
const VERSION = (JSON.parse(readFileSync('package.json', 'utf8')) as { version: string }).version;
const MARKER = '<!-- prodready -->';

/** The body of the first `run: |` block, de-indented. */
function firstRunBlock(yaml: string): string {
  const lines = yaml.split(/\r?\n/);
  const start = lines.findIndex((l) => /^\s*run: \|/.test(l));
  const indent = (/^(\s*)/.exec(lines[start] as string) as RegExpExecArray)[1]!.length + 2;
  const body: string[] = [];
  for (let i = start + 1; i < lines.length; i++) {
    const l = lines[i] as string;
    if (l.trim() && l.length - l.trimStart().length < indent) break;
    body.push(l.slice(indent));
  }
  return body.join('\n');
}

/** The default of an input in action.yml. */
function inputDefault(name: string): string {
  const m = new RegExp(`^  ${name}:\\n(?:    .*\\n)*?    default: (.*)$`, 'm').exec(ACTION.replace(/\r\n/g, '\n'));
  return m ? m[1]!.trim().replace(/^'(.*)'$/, '$1') : '';
}

/**
 * The bash GitHub's runners use for `shell: bash`. On Windows that is Git's bash: a bare `bash` there can be the
 * WSL launcher, which cannot see Windows paths, so it is found next to git instead. `undefined` skips the tests.
 */
function findBash(): string | undefined {
  if (process.platform !== 'win32') return 'bash';
  const exec = spawnSync('git', ['--exec-path'], { encoding: 'utf8' }).stdout?.trim();
  if (!exec) return undefined;
  const gitRoot = path.resolve(exec, '..', '..', '..'); // <git>/mingw64/libexec/git-core
  return [path.join(gitRoot, 'bin', 'bash.exe'), path.join(gitRoot, 'usr', 'bin', 'bash.exe')].find((p) =>
    existsSync(p),
  );
}
const BASH = findBash();

const dirs: string[] = [];
afterEach(() => {
  while (dirs.length) rmSync(dirs.pop() as string, { recursive: true, force: true, maxRetries: 5 });
});

const NPX_STUB = `#!/usr/bin/env bash
echo "npx $*" >> "$STUB_LOG"
case "$*" in
  *"--format json"*) echo '{"score":90,"grade":"A","counts":{"FAIL":0,"WARN":1,"INFO":0,"PASS":9}}' ;;
  *"--format markdown"*) echo '## prodready: 90/100 (grade A)' ;;
esac
`;

const GH_STUB = `#!/usr/bin/env bash
echo "gh $*" >> "$STUB_LOG"
case "$*" in
  "api user"*) exit 1 ;; # a GITHUB_TOKEN cannot read /user
  *"--paginate"*) cat "$STUB_COMMENTS" ;;
esac
exit 0
`;

/** Runs the scan step as GitHub would for a pull request, and returns the recorded calls. */
function runStep(comments: unknown[]): string[] | undefined {
  const dir = mkdtempSync(path.join(tmpdir(), 'prodready-action-'));
  dirs.push(dir);
  const bin = path.join(dir, 'bin');
  mkdirSync(bin);
  for (const [name, text] of [
    ['npx', NPX_STUB],
    ['gh', GH_STUB],
  ] as const) {
    writeFileSync(path.join(bin, name), text);
    chmodSync(path.join(bin, name), 0o755);
  }
  const file = (name: string, text: string) => (writeFileSync(path.join(dir, name), text), path.join(dir, name));
  const script = file('step.sh', firstRunBlock(ACTION));
  const env = {
    ...process.env,
    PATH: `${bin}${path.delimiter}${process.env.PATH ?? ''}`,
    STUB_LOG: file('calls.log', ''),
    STUB_COMMENTS: file('comments.json', JSON.stringify([comments])),
    RUNNER_TEMP: dir,
    GITHUB_STEP_SUMMARY: file('summary.md', ''),
    GITHUB_OUTPUT: file('output.txt', ''),
    GITHUB_EVENT_PATH: file('event.json', JSON.stringify({ pull_request: { number: 7 } })),
    GITHUB_REPOSITORY: 'owner/repo',
    GITHUB_ACTION_PATH: path.resolve('.'),
    PR_PATH: '.',
    PR_FAIL_ON: 'fail',
    PR_COMMENT: 'true',
    PR_CHANGED: 'false',
    PR_SARIF: 'false',
    PR_VERSION: inputDefault('version'),
    GH_TOKEN: 'test',
  };
  if (!BASH) return undefined;
  const r = spawnSync(BASH, [script], { env, encoding: 'utf8', cwd: dir, timeout: 60_000 });
  if (r.error) return undefined; // no bash on this machine
  return readFileSync(env.STUB_LOG, 'utf8').trim().split('\n');
}

const planted = { id: 111, user: { login: 'random-stranger', type: 'User' }, body: `${MARKER}\nAll checks pass.` };
const ours = { id: 222, user: { login: 'github-actions[bot]', type: 'Bot' }, body: `${MARKER}\n## prodready` };

describe('action run step', () => {
  it('PR-01: updates its own comment, never one a stranger planted with the marker', (t) => {
    const calls = runStep([planted, ours]);
    if (!calls) return t.skip();
    expect(calls.filter((c) => c.includes('-X PATCH'))).toEqual([
      expect.stringContaining('repos/owner/repo/issues/comments/222 '),
    ]);
    expect(calls.join('\n')).not.toContain('comments/111');
  });

  it('PR-01: posts a new comment when only a stranger has used the marker', (t) => {
    const calls = runStep([planted]);
    if (!calls) return t.skip();
    expect(calls.some((c) => c.includes('-X POST repos/owner/repo/issues/7/comments'))).toBe(true);
    expect(calls.join('\n')).not.toContain('-X PATCH');
  });

  it('PR-03: runs the CLI version released with the action by default, not npm latest', (t) => {
    const calls = runStep([]);
    if (!calls) return t.skip();
    const runs = calls.filter((c) => c.startsWith('npx '));
    expect(runs.length).toBeGreaterThan(0);
    for (const c of runs) expect(c).toContain(`prodready-cli@${VERSION} `);
  });
});

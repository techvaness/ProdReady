import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import type { RepoContext } from './context.js';
import type { Finding } from './types.js';

export const BASELINE_FILE = '.prodready-baseline.json';

export class BaselineError extends Error {}

/**
 * A stable identity for a finding: its rule, file and message with numbers masked. Line numbers are left
 * out on purpose, so adding code above a known finding does not make it look new, and counts that drift
 * ("12 test files") do not either.
 */
export function fingerprint(f: Pick<Finding, 'ruleId' | 'file' | 'message'>): string {
  const key = `${f.ruleId}|${f.file ?? ''}|${f.message.replace(/[0-9]+/g, '#')}`;
  return createHash('sha256').update(key).digest('hex').slice(0, 16);
}

/** Fingerprints in the repository's baseline file, or `undefined` when there is none. */
export function readBaseline(root: string): Set<string> | undefined {
  let text: string;
  try {
    text = readFileSync(path.join(root, BASELINE_FILE), 'utf8');
  } catch {
    return undefined;
  }
  try {
    const data = JSON.parse(text) as { fingerprints?: unknown };
    if (!Array.isArray(data.fingerprints)) throw new Error('missing "fingerprints" array');
    return new Set(data.fingerprints.filter((x): x is string => typeof x === 'string'));
  } catch (e) {
    throw new BaselineError(`${BASELINE_FILE} is not valid: ${(e as Error).message}`);
  }
}

/** Records every current WARN and FAIL as known. Returns how many were recorded. */
export function writeBaseline(root: string, findings: Finding[]): number {
  const prints = [
    ...new Set(findings.filter((f) => f.status === 'FAIL' || f.status === 'WARN').map(fingerprint)),
  ].sort();
  const body = {
    note: 'Findings recorded here are known and do not fail the build. Fix them over time, then run prodready --update-baseline.',
    fingerprints: prints,
  };
  writeFileSync(path.join(root, BASELINE_FILE), `${JSON.stringify(body, null, 2)}\n`);
  return prints.length;
}

/**
 * Files changed on this branch: everything that differs from the merge-base with `base`, plus untracked
 * files. `base` defaults to the remote's default branch, then main or master.
 */
export function changedFiles(ctx: RepoContext, base?: string): Set<string> {
  if (!ctx.isGitRepo) throw new BaselineError('--changed needs a git repository.');
  const candidates = base ? [base] : [defaultRemoteBranch(ctx), 'origin/main', 'main', 'origin/master', 'master'];
  const ref = candidates.find((c) => c && ctx.git(['rev-parse', '--verify', '--quiet', `${c}^{commit}`]).ok);
  if (!ref) {
    throw new BaselineError(
      base ? `--changed: unknown branch or commit "${base}".` : '--changed: no main or master branch; name one.',
    );
  }
  const mergeBase = ctx.git(['merge-base', 'HEAD', ref]);
  if (!mergeBase.ok) throw new BaselineError(`--changed: "${ref}" shares no history with HEAD.`);
  const diff = ctx.git(['diff', '--name-only', '--relative', '--ignore-submodules=all', mergeBase.stdout]).stdout;
  const untracked = ctx.git(['ls-files', '--others', '--exclude-standard']).stdout;
  return new Set(`${diff}\n${untracked}`.split('\n').filter(Boolean));
}

function defaultRemoteBranch(ctx: RepoContext): string {
  const head = ctx.git(['symbolic-ref', '--short', 'refs/remotes/origin/HEAD']);
  return head.ok ? head.stdout : '';
}

/** True when a finding's file (or folder) is among the changed files. */
export function touches(file: string, changed: Set<string>): boolean {
  if (changed.has(file)) return true;
  const prefix = `${file}/`;
  for (const c of changed) if (c.startsWith(prefix)) return true;
  return false;
}

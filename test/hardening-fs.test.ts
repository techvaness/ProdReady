// Security audit regressions PR-02 and PR-05 (docs/security-audit.md): the scan must not read outside the
// repository, and must not load more of a file than it asked for. Each test failed before the fix.
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { RepoContext } from '../src/context.js';
import { secCommittedSecrets } from '../src/rules/code-security.js';
import { makeRepo } from './helpers.js';

const outside = mkdtempSync(path.join(tmpdir(), 'prodready-outside-'));
afterAll(() => rmSync(outside, { recursive: true, force: true }));

const FAKE_KEY = ['AKIA', 'Z'.repeat(16)].join('');

/** Creates a symlink, or returns false where the OS does not allow it (Windows without Developer Mode). */
function link(target: string, at: string, type: 'file' | 'dir'): boolean {
  mkdirSync(path.dirname(at), { recursive: true });
  try {
    symlinkSync(target, at, type === 'dir' ? 'junction' : 'file');
    return true;
  } catch {
    return false;
  }
}

describe('PR-02: never read outside the repository', () => {
  writeFileSync(path.join(outside, 'credentials'), `aws_access_key_id = ${FAKE_KEY}\n`);
  mkdirSync(path.join(outside, 'dir'), { recursive: true });
  writeFileSync(path.join(outside, 'dir', 'package.json'), '{"name":"outside"}');

  it('does not follow a file symlink that points outside the root', (t) => {
    const root = makeRepo({ 'README.md': '# x' });
    if (!link(path.join(outside, 'credentials'), path.join(root, 'notes.txt'), 'file')) t.skip();
    const ctx = new RepoContext(root);
    expect(ctx.read('notes.txt')).toBe('');
    expect(ctx.exists('notes.txt')).toBe(false);
    expect(secCommittedSecrets.run(ctx).map((c) => c.status)).toEqual(['PASS']);
  });

  it('does not follow a directory symlink that points outside the root', (t) => {
    const root = makeRepo({ 'README.md': '# x' });
    if (!link(path.join(outside, 'dir'), path.join(root, 'apps', 'web'), 'dir')) t.skip();
    const ctx = new RepoContext(root);
    expect(ctx.isDir('apps/web')).toBe(false);
    expect(ctx.list('apps/web')).toEqual([]);
    expect(ctx.read('apps/web/package.json')).toBe('');
    expect(ctx.units).toEqual(['']);
  });

  it('still reads a symlink that stays inside the repository (positive control)', (t) => {
    const root = makeRepo({ 'docs/README.md': '# inside' });
    if (!link(path.join(root, 'docs', 'README.md'), path.join(root, 'README.md'), 'file')) t.skip();
    expect(new RepoContext(root).read('README.md')).toBe('# inside');
  });

  it.skipIf(process.platform === 'win32')('does not read devices such as /dev/zero', () => {
    const root = makeRepo({ 'README.md': '# x' });
    symlinkSync('/dev/zero', path.join(root, 'zero'));
    expect(new RepoContext(root).read('zero')).toBe('');
  });
});

describe('PR-05: reading a huge file costs at most the limit', () => {
  beforeAll(() => {
    execFileSync(process.execPath, [path.resolve('node_modules/tsup/dist/cli-default.js'), '--silent'], {
      stdio: 'ignore',
    });
  }, 120_000);

  it('reads a 256 MB file with a 1 MB limit without loading all of it', () => {
    const root = makeRepo({});
    writeFileSync(path.join(root, 'big.txt'), Buffer.alloc(256 * 1024 * 1024, 97));
    const probe = [
      `const { RepoContext } = await import(${JSON.stringify(new URL('../dist/index.js', import.meta.url).href)});`,
      `const text = new RepoContext(${JSON.stringify(root)}).read('big.txt', 1_000_000);`,
      `console.log(JSON.stringify({ length: text.length, rssMb: Math.round(process.resourceUsage().maxRSS / 1024) }));`,
    ].join('\n');
    const r = spawnSync(process.execPath, ['--input-type=module', '-e', probe], { encoding: 'utf8' });
    const { length, rssMb } = JSON.parse(r.stdout) as { length: number; rssMb: number };
    expect(length).toBe(1_000_000);
    expect(rssMb).toBeLessThan(180);
  }, 60_000);

  it('returns the first bytes exactly (positive control)', () => {
    const root = makeRepo({ 'a.txt': 'hello world' });
    expect(new RepoContext(root).read('a.txt', 5)).toBe('hello');
  });
});

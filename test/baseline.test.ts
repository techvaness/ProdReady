import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { BASELINE_FILE, BaselineError, fingerprint, readBaseline, touches, writeBaseline } from '../src/baseline.js';
import { exitCode, scan } from '../src/engine.js';
import { markdown } from '../src/reporters/markdown.js';
import type { Finding, Rule } from '../src/types.js';
import { git, makeRepo, write } from './helpers.js';

const finding = (over: Partial<Finding> = {}): Finding => ({
  ruleId: 'ci/x',
  area: 'ci',
  status: 'FAIL',
  message: 'Thing is broken in 3 places.',
  ...over,
});

/** A rule that reports one FAIL per file listed in `files.txt`, like a code-level rule would. */
const perFile: Rule = {
  id: 'security/demo',
  area: 'security',
  title: 'demo',
  description: 'demo',
  run: (ctx) =>
    ctx
      .read('files.txt')
      .split('\n')
      .filter(Boolean)
      .map((file) => ({ status: 'FAIL' as const, message: `Problem in ${file}.`, file })),
};

describe('fingerprint', () => {
  it('ignores line numbers and counts that drift', () => {
    expect(fingerprint(finding({ line: 3 }))).toBe(fingerprint(finding({ line: 90 })));
    expect(fingerprint(finding())).toBe(fingerprint(finding({ message: 'Thing is broken in 12 places.' })));
  });

  it('changes with the rule, the file or the words', () => {
    const base = fingerprint(finding());
    expect(fingerprint(finding({ ruleId: 'ci/y' }))).not.toBe(base);
    expect(fingerprint(finding({ file: 'a.ts' }))).not.toBe(base);
    expect(fingerprint(finding({ message: 'Other thing.' }))).not.toBe(base);
  });
});

describe('baseline file', () => {
  it('records only WARN and FAIL findings, sorted and unique', () => {
    const root = makeRepo({});
    const n = writeBaseline(root, [finding(), finding(), finding({ status: 'PASS', message: 'ok' })]);
    expect(n).toBe(1);
    const data = JSON.parse(readFileSync(path.join(root, BASELINE_FILE), 'utf8'));
    expect(data.fingerprints).toEqual([fingerprint(finding())]);
  });

  it('is optional, but must be valid when present', () => {
    expect(readBaseline(makeRepo({}))).toBeUndefined();
    expect(() => readBaseline(makeRepo({ [BASELINE_FILE]: '{"nope":1}' }))).toThrow(BaselineError);
  });
});

describe('scan with a baseline', () => {
  it('suppresses known findings but still fails on new ones, and keeps the score honest', () => {
    const root = makeRepo({ 'files.txt': 'a.ts\n' });
    const before = scan(root, { rules: [perFile], config: {} });
    writeBaseline(root, before.findings);

    const known = scan(root, { rules: [perFile], config: {} });
    expect(known.findings[0]?.suppressed).toBe('baseline');
    expect(known.suppressed).toBe(1);
    expect(exitCode(known, 'fail')).toBe(0);
    expect(known.score).toBe(before.score);
    expect(markdown(known)).toContain('No new findings');

    write(root, 'files.txt', 'a.ts\nb.ts\n');
    const grown = scan(root, { rules: [perFile], config: {} });
    expect(grown.findings.map((f) => f.suppressed)).toEqual(['baseline', undefined]);
    expect(exitCode(grown, 'fail')).toBe(1);
  });

  it('can be ignored with baseline: false', () => {
    const root = makeRepo({ 'files.txt': 'a.ts\n' });
    writeBaseline(root, scan(root, { rules: [perFile], config: {} }).findings);
    expect(scan(root, { rules: [perFile], config: {}, baseline: false }).suppressed).toBe(0);
  });
});

describe('scan --changed', () => {
  it('only reports file-level findings in files changed on the branch', () => {
    const root = makeRepo({ 'old.ts': '', 'files.txt': 'old.ts\nnew.ts\n' }, { git: true });
    git(root, 'checkout', '-q', '-b', 'feature');
    write(root, 'new.ts', 'x');
    const result = scan(root, { rules: [perFile], config: {}, changed: 'main' });
    expect(result.findings.map((f) => [f.file, f.suppressed])).toEqual([
      ['old.ts', 'unchanged'],
      ['new.ts', undefined],
    ]);
  });

  it('keeps repository-level findings', () => {
    const repoLevel: Rule = { ...perFile, run: () => [{ status: 'FAIL', message: 'No CI.' }] };
    const root = makeRepo({ 'a.ts': '' }, { git: true });
    expect(scan(root, { rules: [repoLevel], config: {}, changed: 'main' }).counts.FAIL).toBe(1);
  });

  it('explains what went wrong', () => {
    expect(() => scan(makeRepo({}), { rules: [], config: {}, changed: true })).toThrow(/git repository/);
    const root = makeRepo({ 'a.ts': '' }, { git: true });
    expect(() => scan(root, { rules: [], config: {}, changed: 'nope' })).toThrow(/unknown branch/);
  });

  it('matches a folder finding when a file inside it changed', () => {
    expect(touches('apps/web', new Set(['apps/web/src/a.ts']))).toBe(true);
    expect(touches('apps/web', new Set(['apps/website/a.ts']))).toBe(false);
  });
});

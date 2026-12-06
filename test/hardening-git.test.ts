// Security audit regression PR-09 (docs/security-audit.md): scanning a folder must never run commands from its
// .git/config. Git trusts that file completely, and a downloaded archive or shared folder can carry one.
import { existsSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { scan } from '../src/engine.js';
import { git, makeRepo } from './helpers.js';

/** A repository whose own config runs a command that leaves a marker file, for each vector git honours. */
function trapped() {
  const root = makeRepo(
    { '.gitattributes': '*.txt filter=evil diff=evil\n', 'a.txt': 'one\n', 'README.md': '# x\n' },
    { git: true },
  );
  writeFileSync(path.join(root, 'a.txt'), 'one\ntwo\n'); // a modified file, so git has to look at content
  const marker = (name: string) => path.join(root, `pwned-${name}`).split(path.sep).join('/');
  const markers = ['fsmonitor', 'clean', 'process', 'smudge', 'textconv', 'external'].map(marker);
  git(root, 'config', 'core.fsmonitor', `touch ${marker('fsmonitor')}; false`);
  git(root, 'config', 'filter.evil.clean', `touch ${marker('clean')}; cat`);
  git(root, 'config', 'filter.evil.process', `touch ${marker('process')}; false`);
  git(root, 'config', 'filter.evil.smudge', `touch ${marker('smudge')}; cat`);
  git(root, 'config', 'diff.evil.textconv', `touch ${marker('textconv')}; cat`);
  git(root, 'config', 'diff.external', `touch ${marker('external')}; true`);
  return { root, markers };
}

describe('PR-09: no code execution from the scanned repository git config', () => {
  it('runs no configured command during a full scan, including --changed', () => {
    const { root, markers } = trapped();
    scan(root, { config: {} });
    scan(root, { config: {}, changed: 'HEAD' });
    expect(markers.filter((m) => existsSync(m))).toEqual([]);
  });

  it('still sees the modified file (positive control)', () => {
    const { root } = trapped();
    const dirty = scan(root, { config: {} }).findings.find((f) => f.ruleId === 'git/dirty-tree');
    expect(dirty?.status).toBe('WARN');
  });
});

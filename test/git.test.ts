import { describe, expect, it } from 'vitest';
import { gitBranches, gitDirtyTree, gitHugeCommits, gitRepo, gitUnpushed } from '../src/rules/git.js';
import { git, makeRepo, statuses, write } from './helpers.js';

describe('git/repo', () => {
  it('fails outside a git repository', () => {
    expect(statuses(gitRepo, makeRepo({ 'a.txt': '' }))).toEqual(['FAIL']);
  });

  it('fails without a remote', () => {
    expect(statuses(gitRepo, makeRepo({ 'a.txt': '' }, { git: true }))).toEqual(['FAIL']);
  });

  it('passes with a remote', () => {
    expect(statuses(gitRepo, makeRepo({ 'a.txt': '' }, { remote: true }))).toEqual(['PASS']);
  });
});

describe('git/dirty-tree', () => {
  it('does not apply outside git', () => {
    expect(statuses(gitDirtyTree, makeRepo({}))).toEqual([]);
  });

  it('warns about uncommitted files and passes when clean', () => {
    const root = makeRepo({ 'a.txt': '' }, { git: true });
    expect(statuses(gitDirtyTree, root)).toEqual(['PASS']);
    write(root, 'b.txt', 'new');
    expect(statuses(gitDirtyTree, root)).toEqual(['WARN']);
  });
});

describe('git/unpushed', () => {
  it('passes when everything is pushed and warns about local commits', () => {
    const root = makeRepo({ 'a.txt': '' }, { remote: true });
    expect(statuses(gitUnpushed, root)).toEqual(['PASS']);
    git(root, 'commit', '-q', '--allow-empty', '-m', 'local');
    expect(statuses(gitUnpushed, root)).toEqual(['WARN']);
  });

  it('fails at ten or more unpushed commits', () => {
    const root = makeRepo({ 'a.txt': '' }, { remote: true });
    for (let i = 0; i < 10; i++) git(root, 'commit', '-q', '--allow-empty', '-m', `c${i}`);
    expect(statuses(gitUnpushed, root)).toEqual(['FAIL']);
  });
});

describe('git/branches', () => {
  it('warns about piles of merged branches', () => {
    const root = makeRepo({ 'a.txt': '' }, { git: true });
    for (let i = 0; i < 5; i++) git(root, 'branch', `old-${i}`);
    expect(statuses(gitBranches, root)).toEqual(['WARN']);
  });

  it('passes a tidy repository', () => {
    expect(statuses(gitBranches, makeRepo({ 'a.txt': '' }, { git: true }))).toEqual(['PASS']);
  });
});

describe('git/huge-commits', () => {
  it('warns about a commit adding more than 2,000 lines', () => {
    const root = makeRepo({ 'big.txt': 'x\n'.repeat(2500) }, { git: true });
    expect(statuses(gitHugeCommits, root)).toEqual(['WARN']);
  });

  it('passes small commits', () => {
    expect(statuses(gitHugeCommits, makeRepo({ 'a.txt': 'x\n' }, { git: true }))).toEqual(['PASS']);
  });
});

describe('git/huge-commits ignores generated files', () => {
  it('does not count lockfiles', () => {
    const root = makeRepo({ 'package-lock.json': 'x\n'.repeat(5000), 'a.txt': 'x\n' }, { git: true });
    expect(statuses(gitHugeCommits, root)).toEqual(['PASS']);
  });
});

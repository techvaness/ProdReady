import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach } from 'vitest';
import { RepoContext } from '../src/context.js';
import type { Check, Rule } from '../src/types.js';

const made: string[] = [];

afterEach(() => {
  while (made.length) rmSync(made.pop() as string, { recursive: true, force: true });
});

export interface RepoOptions {
  /** Run `git init` and commit everything. */
  git?: boolean;
  /** Also create a bare remote and push to it. */
  remote?: boolean;
}

/** Writes a throwaway repository to the temp folder. Deleted after each test. */
export function makeRepo(files: Record<string, string>, opts: RepoOptions = {}): string {
  const root = mkdtempSync(path.join(tmpdir(), 'prodready-'));
  made.push(root);
  for (const [rel, text] of Object.entries(files)) {
    const file = path.join(root, rel);
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, text);
  }
  if (opts.git || opts.remote) {
    git(root, 'init', '-q', '-b', 'main');
    git(root, 'add', '-A');
    git(root, 'commit', '-q', '--allow-empty', '-m', 'initial');
  }
  if (opts.remote) {
    const bare = mkdtempSync(path.join(tmpdir(), 'prodready-remote-'));
    made.push(bare);
    git(bare, 'init', '-q', '--bare');
    git(root, 'remote', 'add', 'origin', bare);
    git(root, 'push', '-q', 'origin', 'main');
  }
  return root;
}

export function git(cwd: string, ...args: string[]): string {
  return execFileSync(
    'git',
    ['-c', 'user.name=test', '-c', 'user.email=test@example.com', '-c', 'commit.gpgsign=false', ...args],
    {
      cwd,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    },
  );
}

export function write(root: string, rel: string, text: string): void {
  const file = path.join(root, rel);
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, text);
}

/** Runs one rule against a folder. */
export function check(rule: Rule, root: string): Check[] {
  return rule.run(new RepoContext(root));
}

/** The statuses a rule produced, for terse assertions. */
export function statuses(rule: Rule, root: string): string[] {
  return check(rule, root).map((c) => c.status);
}

/** A few source files so rules that need real code apply. */
export const SOME_SOURCE = {
  'src/a.ts': 'export const a = 1;\n',
  'src/b.ts': 'export const b = 2;\n',
  'src/c.ts': 'export const c = 3;\n',
  'src/d.ts': 'export const d = 4;\n',
};

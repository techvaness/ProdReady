import { describe, expect, it } from 'vitest';
import { RepoContext } from '../src/context.js';
import { scan } from '../src/engine.js';
import { globToRegExp, matcher } from '../src/glob.js';
import { secEnvIgnored } from '../src/rules/security.js';
import { makeRepo, statuses, write } from './helpers.js';

const m = (glob: string, path: string) => globToRegExp(glob).test(path);

describe('globToRegExp', () => {
  it('matches a bare name at any depth, and everything inside a matching folder', () => {
    expect(m('generated', 'generated/a.ts')).toBe(true);
    expect(m('generated', 'src/generated/a.ts')).toBe(true);
    expect(m('generated', 'src/generated.ts')).toBe(false);
  });

  it('anchors patterns that contain a slash', () => {
    expect(m('src/legacy', 'src/legacy/a.ts')).toBe(true);
    expect(m('src/legacy', 'app/src/legacy/a.ts')).toBe(false);
    expect(m('/docs', 'docs/a.md')).toBe(true);
    expect(m('fixtures/', 'fixtures/x.json')).toBe(true);
  });

  it('keeps * inside one segment and lets ** cross segments', () => {
    expect(m('*.min.js', 'public/js/app.min.js')).toBe(true);
    expect(m('src/*.ts', 'src/a.ts')).toBe(true);
    expect(m('src/*.ts', 'src/deep/a.ts')).toBe(false);
    expect(m('src/**/*.ts', 'src/deep/er/a.ts')).toBe(true);
    expect(m('src/**/*.ts', 'src/a.ts')).toBe(true);
  });

  it('treats regex characters literally', () => {
    expect(m('a+b(1).ts', 'a+b(1).ts')).toBe(true);
    expect(m('a.ts', 'abts')).toBe(false);
    expect(m('[x].ts', '[x].ts')).toBe(true);
    expect(m('?.ts', 'a.ts')).toBe(true);
  });

  it('accepts Windows separators', () => {
    expect(m('src\\gen', 'src/gen/a.ts')).toBe(true);
  });
});

describe('matcher', () => {
  it('skips blanks and comments, and matches nothing when empty', () => {
    expect(matcher([])('a.ts')).toBe(false);
    expect(matcher(['', '# note', 'a.ts'])('a.ts')).toBe(true);
  });
});

describe('git-aware file list', () => {
  it('leaves out files git ignores, such as a local .env', () => {
    const root = makeRepo({ '.gitignore': '.env\nlocal-notes/\n', 'src/a.ts': '' }, { git: true });
    write(root, '.env', 'SECRET=real');
    write(root, 'local-notes/todo.md', '');
    write(root, 'src/new.ts', '');
    expect(new RepoContext(root).files).toEqual(['.gitignore', 'src/a.ts', 'src/new.ts']);
  });

  it('still skips dependency folders that happen to be committed', () => {
    const root = makeRepo({ 'vendor/lib.php': '', 'app/a.php': '' }, { git: true });
    expect(new RepoContext(root).files).toEqual(['app/a.php']);
  });

  it('applies ignore globs from the options', () => {
    const root = makeRepo({ 'src/a.ts': '', 'src/gen/b.ts': '' });
    expect(new RepoContext(root, { ignore: ['src/gen'] }).files).toEqual(['src/a.ts']);
  });

  it('does not report an ignored local .env as committed', () => {
    const root = makeRepo({ '.gitignore': '.env\n' }, { git: true });
    write(root, '.env', 'KEY=1');
    expect(statuses(secEnvIgnored, root)).toEqual(['PASS']);
  });
});

describe('ignore in config', () => {
  it('removes ignored files from every rule', () => {
    const files = { 'src/a.ts': '', 'src/b.ts': '', 'src/c.ts': '', 'src/d.ts': '' };
    const plain = scan(makeRepo(files), { config: {} });
    const ignored = scan(makeRepo(files), { config: { ignore: ['src'] } });
    expect(plain.findings.some((f) => f.ruleId === 'tests/per-unit')).toBe(true);
    expect(ignored.findings.some((f) => f.ruleId === 'tests/per-unit')).toBe(false);
  });
});

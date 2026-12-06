import { describe, expect, it } from 'vitest';
import { RepoContext, basename, dirname, extname } from '../src/context.js';
import { makeRepo } from './helpers.js';

describe('RepoContext', () => {
  it('walks source but skips dependencies, build output and hidden folders', () => {
    const root = makeRepo({
      'src/a.ts': '',
      'node_modules/x/index.js': '',
      'dist/a.js': '',
      '.idea/workspace.xml': '',
      '.github/workflows/ci.yml': '',
      '.env.example': '',
    });
    expect(new RepoContext(root).files).toEqual(['.env.example', '.github/workflows/ci.yml', 'src/a.ts']);
  });

  it('reads files and returns an empty string for missing ones', () => {
    const ctx = new RepoContext(makeRepo({ 'a.txt': 'hello' }));
    expect(ctx.read('a.txt')).toBe('hello');
    expect(ctx.read('missing.txt')).toBe('');
  });

  it('treats the root as the only unit of a plain repo', () => {
    expect(new RepoContext(makeRepo({ 'package.json': '{}' })).units).toEqual(['']);
  });

  it('finds monorepo units with a manifest', () => {
    const ctx = new RepoContext(
      makeRepo({
        'apps/web/package.json': '{}',
        'apps/api/composer.json': '{}',
        'apps/notes/readme.md': '',
        'packages/ui/package.json': '{}',
      }),
    );
    expect(ctx.units).toEqual(['apps/api', 'apps/web', 'packages/ui']);
  });

  it('adds resources/js as a unit in a Laravel app', () => {
    const ctx = new RepoContext(makeRepo({ artisan: '', 'composer.json': '{}', 'resources/js/app.js': '' }));
    expect(ctx.units).toEqual(['', 'resources/js']);
  });

  it('never throws from git outside a repository', () => {
    const ctx = new RepoContext(makeRepo({}));
    expect(ctx.git(['log']).ok).toBe(false);
  });

  it('has path helpers that work on repository relative paths', () => {
    expect(basename('a/b/c.test.ts')).toBe('c.test.ts');
    expect(dirname('a/b/c.ts')).toBe('a/b');
    expect(dirname('c.ts')).toBe('');
    expect(extname('a/b.config.ts')).toBe('.ts');
    expect(extname('.gitignore')).toBe('');
  });
});

import { describe, expect, it } from 'vitest';
import { testsE2e, testsPerUnit } from '../src/rules/tests.js';
import { isTestFile } from '../src/rules/units.js';
import { SOME_SOURCE, check, makeRepo, statuses } from './helpers.js';

describe('isTestFile', () => {
  it.each([
    'a.test.ts',
    'a.spec.js',
    'UserTest.php',
    'x_test.go',
    'test_x.py',
    'tests/Feature/A.php',
    'src/__tests__/a.ts',
    'e2e/login.ts',
  ])('treats %s as a test', (f) => expect(isTestFile(f)).toBe(true));

  it.each(['src/a.ts', 'src/testing.ts', 'latest/a.ts'])('treats %s as source', (f) =>
    expect(isTestFile(f)).toBe(false),
  );
});

describe('tests/per-unit', () => {
  it('fails an app with source and no tests', () => {
    expect(statuses(testsPerUnit, makeRepo(SOME_SOURCE))).toEqual(['FAIL']);
  });

  it('warns when tests are thin', () => {
    const files = {
      ...SOME_SOURCE,
      'src/e.ts': '',
      'src/f.ts': '',
      'src/g.ts': '',
      'src/h.ts': '',
      'src/i.ts': '',
      'src/a.test.ts': '',
    };
    expect(statuses(testsPerUnit, makeRepo(files))).toEqual(['WARN']);
  });

  it('passes a well tested app', () => {
    expect(statuses(testsPerUnit, makeRepo({ ...SOME_SOURCE, 'test/a.test.ts': '' }))).toEqual(['PASS']);
  });

  it('skips tiny units', () => {
    expect(statuses(testsPerUnit, makeRepo({ 'index.js': '' }))).toEqual([]);
  });

  it('reports each monorepo app and notes shared root tests', () => {
    const root = makeRepo({
      'apps/web/package.json': '{}',
      'apps/web/src/a.ts': '',
      'apps/web/src/b.ts': '',
      'apps/web/src/c.ts': '',
      'apps/api/package.json': '{}',
      'apps/api/src/a.ts': '',
      'apps/api/src/b.ts': '',
      'apps/api/src/c.ts': '',
      'apps/api/src/a.test.ts': '',
      'tests/shared.test.ts': '',
    });
    const checks = check(testsPerUnit, root);
    expect(checks.map((c) => c.status)).toEqual(['INFO', 'PASS', 'WARN']);
    expect(checks[2]?.message).toContain('apps/web');
  });
});

describe('tests/e2e', () => {
  it('warns without e2e tooling', () => {
    expect(statuses(testsE2e, makeRepo(SOME_SOURCE))).toEqual(['WARN']);
  });

  it('finds Playwright and Maestro', () => {
    expect(statuses(testsE2e, makeRepo({ ...SOME_SOURCE, 'playwright.config.ts': '' }))).toEqual(['PASS']);
    expect(statuses(testsE2e, makeRepo({ ...SOME_SOURCE, '.maestro/login.yaml': '' }))).toEqual(['PASS']);
  });
});

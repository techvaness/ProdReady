import { basename, dirname } from '../context.js';
import type { Check, Rule } from '../types.js';
import { plural } from '../text.js';
import { E2E_MARKERS } from './patterns.js';
import { isLibrary, sharedRootTests, unitStats } from './units.js';

export const testsPerUnit: Rule = {
  id: 'tests/per-unit',
  area: 'tests',
  title: 'Every app has tests',
  description: 'Code without tests breaks silently the next time someone changes it.',
  run(ctx) {
    const shared = sharedRootTests(ctx);
    const out: Check[] = [];
    if (shared) {
      out.push({
        status: 'INFO',
        message: `${shared} shared test files in the root test folder; they may cover the apps below.`,
      });
    }
    for (const u of unitStats(ctx)) {
      if (u.src < 3) continue;
      if (u.tests === 0) {
        out.push({
          status: shared ? 'WARN' : 'FAIL',
          message: `${u.label}: ${plural(u.src, 'source file')} and no tests of its own.`,
          fix: 'Add a test runner and a first test, then a test with every change.',
          file: u.unit || undefined,
        });
      } else if (u.tests * 4 < u.src) {
        out.push({
          status: 'WARN',
          message: `${u.label}: ${plural(u.tests, 'test file')} for ${plural(u.src, 'source file')}.`,
          fix: 'Coverage is thin: add tests for every file you touch.',
          file: u.unit || undefined,
        });
      } else {
        out.push({
          status: 'PASS',
          message: `${u.label}: ${plural(u.tests, 'test file')} for ${plural(u.src, 'source file')}.`,
        });
      }
    }
    return out;
  },
};

export const testsE2e: Rule = {
  id: 'tests/e2e',
  area: 'tests',
  title: 'End-to-end tests',
  description: 'Unit tests pass while the login page is broken; end-to-end tests catch what users see.',
  run(ctx) {
    if (isLibrary(ctx) || !unitStats(ctx).some((u) => u.src >= 3)) return [];
    const found = ctx.files.filter((f) => {
      const name = basename(f);
      return E2E_MARKERS.some((m) => name.startsWith(m) || name.includes(m)) || basename(dirname(f)) === '.maestro';
    });
    if (found.length) {
      return [{ status: 'PASS', message: `End-to-end tooling: ${[...new Set(found)].slice(0, 3).join(', ')}.` }];
    }
    return [
      {
        status: 'WARN',
        message: 'No end-to-end test tooling (Playwright, Cypress, Detox or Maestro).',
        fix: 'Add Playwright (web) or Maestro (mobile) with one test of the main user journey.',
      },
    ];
  },
};

export const testRules = [testsPerUnit, testsE2e];

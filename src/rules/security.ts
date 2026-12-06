import { basename } from '../context.js';
import type { Rule } from '../types.js';

/** `.env`, `.env.local`, `.env.production` and friends, but not the documented examples. */
const SECRET_ENV_RE = /^\.env(\.(?!example$|sample$|template$|dist$)[\w.-]+)?$/;

/** `.env.testing` and `.env.test` usually hold dummy values and are often committed on purpose. */
const TEST_ENV_RE = /^\.env\.(test|testing|ci)$/;

export const secEnvIgnored: Rule = {
  id: 'security/env-ignored',
  area: 'security',
  title: 'Secrets stay out of git',
  description: 'A committed .env file leaks every key in it to anyone who can read the repository, forever.',
  run(ctx) {
    if (ctx.isGitRepo) {
      const tracked = ctx
        .git(['ls-files'])
        .stdout.split('\n')
        .filter((f) => SECRET_ENV_RE.test(basename(f)));
      const real = tracked.filter((f) => !TEST_ENV_RE.test(basename(f)));
      if (real.length) {
        return [
          {
            status: 'FAIL',
            message: `Environment files are committed: ${real.slice(0, 3).join(', ')}.`,
            fix: 'Rotate every key in them, `git rm --cached` the files, and add them to .gitignore.',
            file: real[0],
          },
        ];
      }
      if (tracked.length) {
        return [
          {
            status: 'WARN',
            message: `Test environment file committed: ${tracked.slice(0, 3).join(', ')}.`,
            fix: 'Fine if it holds only dummy values; make sure no real key is in it.',
            file: tracked[0],
          },
        ];
      }
    }
    const ignore = ctx.read('.gitignore');
    if (!/^\s*\/?\.env\b/m.test(ignore)) {
      return [
        {
          status: 'WARN',
          message: '.gitignore does not ignore .env files.',
          fix: 'Add `.env` and `.env.*` (with `!.env.example`) to .gitignore before someone commits secrets.',
          file: '.gitignore',
        },
      ];
    }
    return [{ status: 'PASS', message: '.env files are ignored and none are committed.' }];
  },
};

const LOCKS: Record<string, string[]> = {
  'package.json': ['package-lock.json', 'pnpm-lock.yaml', 'yarn.lock', 'bun.lockb', 'bun.lock', 'npm-shrinkwrap.json'],
  'composer.json': ['composer.lock'],
  'pyproject.toml': ['poetry.lock', 'uv.lock', 'pdm.lock', 'Pipfile.lock', 'requirements.txt'],
};

export const secLockfile: Rule = {
  id: 'security/lockfile',
  area: 'security',
  title: 'Dependencies are locked',
  description: 'Without a lockfile every install can pull a different, possibly compromised, version.',
  run(ctx) {
    const manifests = Object.keys(LOCKS).filter((m) => ctx.exists(m));
    if (!manifests.length) return [];
    const missing = manifests.filter((m) => !(LOCKS[m] ?? []).some((l) => ctx.exists(l)));
    if (missing.length) {
      return missing.map((m) => ({
        status: 'WARN' as const,
        message: `${m} has no lockfile next to it.`,
        fix: 'Commit the lockfile your package manager writes, and install with it in CI (npm ci, composer install).',
        file: m,
      }));
    }
    return [{ status: 'PASS', message: 'Dependencies are locked.' }];
  },
};

export const securityRules = [secEnvIgnored, secLockfile];

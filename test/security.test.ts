import { describe, expect, it } from 'vitest';
import { secEnvIgnored, secLockfile } from '../src/rules/security.js';
import { git, makeRepo, statuses } from './helpers.js';

describe('security/env-ignored', () => {
  it('fails when a real .env file is committed', () => {
    const root = makeRepo({ '.env': 'KEY=secret', '.gitignore': '' }, { git: true });
    expect(statuses(secEnvIgnored, root)).toEqual(['FAIL']);
  });

  it('only warns about a committed .env.testing', () => {
    const root = makeRepo({ '.env.testing': 'DB=sqlite', '.gitignore': '.env\n' }, { git: true });
    expect(statuses(secEnvIgnored, root)).toEqual(['WARN']);
  });

  it('does not count .env.example as a secret', () => {
    const root = makeRepo({ '.env.example': 'KEY=', '.gitignore': '.env\n' }, { git: true });
    expect(statuses(secEnvIgnored, root)).toEqual(['PASS']);
  });

  it('warns when .gitignore does not cover .env', () => {
    expect(statuses(secEnvIgnored, makeRepo({ '.gitignore': 'node_modules\n' }))).toEqual(['WARN']);
  });

  it('passes an ignored, uncommitted .env', () => {
    const root = makeRepo({ '.gitignore': '.env\n' }, { git: true });
    git(root, 'status');
    expect(statuses(secEnvIgnored, root)).toEqual(['PASS']);
  });
});

describe('security/lockfile', () => {
  it('does not apply without a manifest', () => {
    expect(statuses(secLockfile, makeRepo({}))).toEqual([]);
  });

  it('warns about each manifest without a lockfile', () => {
    expect(statuses(secLockfile, makeRepo({ 'package.json': '{}', 'composer.json': '{}' }))).toEqual(['WARN', 'WARN']);
  });

  it('accepts any package manager lockfile', () => {
    expect(statuses(secLockfile, makeRepo({ 'package.json': '{}', 'pnpm-lock.yaml': '' }))).toEqual(['PASS']);
  });
});

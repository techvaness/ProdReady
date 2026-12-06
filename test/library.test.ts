import { describe, expect, it } from 'vitest';
import { RepoContext } from '../src/context.js';
import { obsErrorTracker, obsHealthEndpoint, obsStructuredLogger } from '../src/rules/observability.js';
import { testsE2e } from '../src/rules/tests.js';
import { isLibrary } from '../src/rules/units.js';
import { SOME_SOURCE, makeRepo, statuses } from './helpers.js';

const lib = (pkg: object) => isLibrary(new RepoContext(makeRepo({ 'package.json': JSON.stringify(pkg) })));

describe('isLibrary', () => {
  it('recognises CLIs and published packages', () => {
    expect(lib({ name: 'x', bin: { x: 'cli.js' } })).toBe(true);
    expect(lib({ name: 'x', exports: './index.js' })).toBe(true);
    expect(lib({ name: 'x', main: 'index.js' })).toBe(true);
  });

  it('treats apps as apps', () => {
    expect(lib({ name: 'x', main: 'server.js', dependencies: { express: '5' } })).toBe(false);
    expect(lib({ name: 'x', private: true, main: 'index.js' })).toBe(false);
    expect(lib({ name: 'x', scripts: { start: 'node .' } })).toBe(false);
  });

  it('treats Laravel apps as apps and composer libraries as libraries', () => {
    expect(isLibrary(new RepoContext(makeRepo({ artisan: '', 'composer.json': '{}' })))).toBe(false);
    expect(isLibrary(new RepoContext(makeRepo({ 'composer.json': '{"type":"library"}' })))).toBe(true);
  });

  it('never calls a monorepo a library', () => {
    const root = makeRepo({ 'package.json': '{"bin":"x"}', 'apps/web/package.json': '{}' });
    expect(isLibrary(new RepoContext(root))).toBe(false);
  });
});

describe('service-only rules skip libraries and CLIs', () => {
  const root = () => makeRepo({ ...SOME_SOURCE, 'package.json': JSON.stringify({ name: 'cli', bin: 'cli.js' }) });

  it.each([obsErrorTracker, obsHealthEndpoint, obsStructuredLogger, testsE2e])('$id does not apply', (rule) => {
    expect(statuses(rule, root())).toEqual([]);
  });
});

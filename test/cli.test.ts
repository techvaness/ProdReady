import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { SOME_SOURCE, makeRepo } from './helpers.js';

const CLI = path.resolve('dist/cli.js');

function run(...args: string[]) {
  const r = spawnSync(process.execPath, [CLI, ...args], { encoding: 'utf8', env: { ...process.env, NO_COLOR: '1' } });
  return { code: r.status, out: r.stdout, err: r.stderr };
}

beforeAll(() => {
  execFileSync(process.execPath, [path.resolve('node_modules/tsup/dist/cli-default.js'), '--silent'], {
    stdio: 'ignore',
  });
}, 120_000);

describe('cli', () => {
  it('exits 1 with the failures on a bare repository', () => {
    const r = run(makeRepo(SOME_SOURCE));
    expect(r.code).toBe(1);
    expect(r.out).toContain('No CI pipeline');
  });

  it('exits 0 with --fail-on never', () => {
    expect(run(makeRepo(SOME_SOURCE), '--fail-on', 'never').code).toBe(0);
  });

  it('prints JSON', () => {
    const r = run(makeRepo({}), '--json', '--fail-on', 'never');
    expect(JSON.parse(r.out)).toHaveProperty('score');
  });

  it('exits 2 for a missing path or a bad config', () => {
    expect(run('/definitely/not/here').code).toBe(2);
    const bad = run(makeRepo({ 'prodready.config.json': '{' }));
    expect(bad.code).toBe(2);
    expect(bad.err).toContain('not valid JSON');
  });

  it('exits 2 on an unknown option', () => {
    expect(run('--format', 'xml').code).toBe(2);
  });

  it('init writes a starter config once and never overwrites it', () => {
    const root = makeRepo({});
    expect(run('init', root).out).toContain('Created prodready.config.json');
    const file = path.join(root, 'prodready.config.json');
    expect(JSON.parse(readFileSync(file, 'utf8'))).toMatchObject({ rules: {}, ignore: [] });
    writeFileSync(file, '{"rules":{"docs/license":"off"}}');
    expect(run('init', root).out).toContain('already exists');
    expect(readFileSync(file, 'utf8')).toBe('{"rules":{"docs/license":"off"}}');
  });

  it('accepts the explicit scan command too', () => {
    expect(run('scan', makeRepo(SOME_SOURCE)).code).toBe(1);
  });

  it('records a baseline, then passes until something new appears', () => {
    const root = makeRepo(SOME_SOURCE);
    expect(run(root).code).toBe(1);
    expect(run(root, '--update-baseline').out).toMatch(/Recorded \d+ known findings/);
    const quiet = run(root);
    expect(quiet.code).toBe(0);
    expect(quiet.out).toContain('suppressed');
    expect(run(root, '--no-baseline').code).toBe(1);
  });

  it('exits 2 when --changed has no git history to compare with', () => {
    expect(run(makeRepo({}), '--changed').code).toBe(2);
  });

  it('writes any format to a file with --output', () => {
    const root = makeRepo(SOME_SOURCE);
    const file = path.join(root, 'report.html');
    const r = run(root, '-f', 'html', '-o', file, '--fail-on', 'never');
    expect(r.out).toMatch(/html report written to/);
    expect(readFileSync(file, 'utf8')).toContain('<!doctype html>');
    expect(JSON.parse(run(root, '-f', 'sarif', '--fail-on', 'never').out).version).toBe('2.1.0');
  });

  it('lists rules', () => {
    expect(run('--list-rules').out).toContain('ci/runs-tests');
  });
});

import { describe, expect, it } from 'vitest';
import { ConfigError, loadConfig } from '../src/config.js';
import { ScanError, exitCode, scan } from '../src/engine.js';
import { builtinRules } from '../src/rules/index.js';
import { grade, score } from '../src/score.js';
import type { Finding, Rule } from '../src/types.js';
import { makeRepo } from './helpers.js';

const rule = (id: string, status: 'FAIL' | 'WARN' | 'PASS'): Rule => ({
  id,
  area: 'ci',
  title: id,
  description: id,
  run: () => [{ status, message: id }],
});

describe('scan', () => {
  it('rejects a path that is not a directory', () => {
    expect(() => scan('/definitely/not/here')).toThrow(ScanError);
  });

  it('stamps findings with their rule and area', () => {
    const result = scan(makeRepo({}), { rules: [rule('ci/x', 'WARN')], config: {} });
    expect(result.findings).toEqual([{ status: 'WARN', message: 'ci/x', ruleId: 'ci/x', area: 'ci' }]);
    expect(result.counts).toMatchObject({ WARN: 1, FAIL: 0 });
  });

  it('applies off, warn and fail overrides from config', () => {
    const rules = [rule('ci/a', 'FAIL'), rule('ci/b', 'FAIL'), rule('ci/c', 'WARN')];
    const result = scan(makeRepo({}), { rules, config: { rules: { 'ci/a': 'off', 'ci/b': 'warn', 'ci/c': 'fail' } } });
    expect(result.findings.map((f) => [f.ruleId, f.status])).toEqual([
      ['ci/b', 'WARN'],
      ['ci/c', 'FAIL'],
    ]);
  });

  it('turns a crashing rule into an INFO finding instead of aborting', () => {
    const boom: Rule = {
      ...rule('ci/boom', 'PASS'),
      run: () => {
        throw new Error('kaput');
      },
    };
    const result = scan(makeRepo({}), { rules: [boom], config: {} });
    expect(result.findings[0]).toMatchObject({ status: 'INFO', ruleId: 'ci/boom' });
    expect(result.findings[0]?.message).toContain('kaput');
  });

  it('reads the config file from the repository', () => {
    const root = makeRepo({ 'prodready.config.json': '{"rules":{"ci/a":"off"}}' });
    expect(scan(root, { rules: [rule('ci/a', 'FAIL')] }).findings).toEqual([]);
  });

  it('runs every built-in rule on an empty folder without crashing', () => {
    const result = scan(makeRepo({}));
    expect(result.findings.some((f) => f.message.startsWith('Rule crashed'))).toBe(false);
  });
});

describe('built-in rules', () => {
  it('have unique ids prefixed with their area', () => {
    const ids = builtinRules.map((r) => r.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const r of builtinRules) expect(r.id.startsWith(`${r.area}/`)).toBe(true);
  });
});

describe('loadConfig', () => {
  it('falls back to the "prodready" key in package.json', () => {
    const root = makeRepo({ 'package.json': '{"prodready":{"rules":{"docs/license":"off"}}}' });
    expect(loadConfig(root)).toEqual({ rules: { 'docs/license': 'off' } });
  });

  it('rejects invalid JSON and unknown settings', () => {
    expect(() => loadConfig(makeRepo({ 'prodready.config.json': '{' }))).toThrow(ConfigError);
    expect(() => loadConfig(makeRepo({ 'prodready.config.json': '{"rules":{"x":"loud"}}' }))).toThrow(ConfigError);
  });

  it('reads ignore globs and rejects anything but strings', () => {
    expect(loadConfig(makeRepo({ 'prodready.config.json': '{"ignore":["src/gen"]}' }))).toEqual({
      ignore: ['src/gen'],
    });
    expect(() => loadConfig(makeRepo({ 'prodready.config.json': '{"ignore":"src"}' }))).toThrow(ConfigError);
    expect(() => loadConfig(makeRepo({ 'prodready.config.json': '{"ignore":[1]}' }))).toThrow(ConfigError);
  });

  it('accepts the $schema key the starter config writes', async () => {
    const { starterConfig } = await import('../src/config.js');
    expect(loadConfig(makeRepo({ 'prodready.config.json': starterConfig() }))).toEqual({ rules: {}, ignore: [] });
  });

  it('returns an empty config when there is none', () => {
    expect(loadConfig(makeRepo({}))).toEqual({});
  });
});

describe('score', () => {
  const f = (ruleId: string, area: Finding['area'], status: Finding['status']): Finding => ({
    ruleId,
    area,
    status,
    message: '',
  });

  it('scores a rule by its worst finding and weights areas', () => {
    const result = score([
      f('ci/a', 'ci', 'PASS'),
      f('ci/b', 'ci', 'PASS'),
      f('ci/b', 'ci', 'FAIL'),
      f('docs/a', 'docs', 'WARN'),
    ]);
    const ci = result.areas.find((a) => a.area === 'ci');
    expect(ci?.score).toBe(50);
    // (50 * 3 + 50 * 1) / 4
    expect(result.score).toBe(50);
  });

  it('ignores INFO and leaves empty areas unscored', () => {
    const result = score([f('ci/a', 'ci', 'PASS'), f('docs/a', 'docs', 'INFO')]);
    expect(result.score).toBe(100);
    expect(result.areas.find((a) => a.area === 'docs')?.score).toBeNull();
  });

  it('grades on a fixed scale', () => {
    expect([95, 80, 65, 45, 10].map(grade)).toEqual(['A', 'B', 'C', 'D', 'F']);
  });
});

describe('exitCode', () => {
  const result = (FAIL: number, WARN: number) =>
    scan(makeRepo({}), {
      config: {},
      rules: [...Array(FAIL)]
        .map((_, i) => rule(`ci/f${i}`, 'FAIL'))
        .concat([...Array(WARN)].map((_, i) => rule(`ci/w${i}`, 'WARN'))),
    });

  it('is 1 on a FAIL by default and 0 otherwise', () => {
    expect(exitCode(result(1, 0), 'fail')).toBe(1);
    expect(exitCode(result(0, 3), 'fail')).toBe(0);
  });

  it('honours --fail-on warn and never', () => {
    expect(exitCode(result(0, 1), 'warn')).toBe(1);
    expect(exitCode(result(5, 5), 'never')).toBe(0);
  });
});

import { stripVTControlCharacters } from 'node:util';
import { describe, expect, it } from 'vitest';
import { scan } from '../src/engine.js';
import { json } from '../src/reporters/json.js';
import { markdown } from '../src/reporters/markdown.js';
import { bar, pretty } from '../src/reporters/pretty.js';
import type { Rule } from '../src/types.js';
import { makeRepo } from './helpers.js';

const rules: Rule[] = [
  {
    id: 'ci/present',
    area: 'ci',
    title: '',
    description: '',
    run: () => [{ status: 'FAIL', message: 'No CI | at all', fix: 'Add one.' }],
  },
  {
    id: 'docs/readme',
    area: 'docs',
    title: '',
    description: '',
    run: () => [{ status: 'PASS', message: 'README present.' }],
  },
  {
    id: 'tests/e2e',
    area: 'tests',
    title: '',
    description: '',
    run: () => [{ status: 'WARN', message: 'No e2e.', file: 'e2e', line: 3 }],
  },
];

describe('reporters', () => {
  const result = () => ({ ...scan(makeRepo({}), { rules, config: {} }), root: '/repo', version: '0.0.0' });

  it('markdown lists what to fix and escapes table pipes', () => {
    expect(markdown(result())).toMatchSnapshot();
  });

  it('pretty hides passing checks unless verbose', () => {
    const plain = stripVTControlCharacters;
    expect(plain(pretty(result()))).not.toContain('README present.');
    expect(plain(pretty(result(), true))).toContain('README present.');
    expect(plain(pretty(result()))).toContain('fix: Add one.');
  });

  it('json round-trips the result', () => {
    expect(JSON.parse(json(result())).findings).toHaveLength(3);
  });

  it('draws score bars', () => {
    expect(bar(50, 10)).toBe('█████░░░░░');
    expect(bar(100, 4)).toBe('████');
  });
});

describe('plural', () => {
  it('only adds an s when the count is not one', async () => {
    const { plural } = await import('../src/text.js');
    expect(plural(1, 'test file')).toBe('1 test file');
    expect(plural(0, 'warning')).toBe('0 warnings');
  });
});

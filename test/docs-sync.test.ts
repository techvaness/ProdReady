import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { injectRulesTable, rulesTable } from '../src/docs.js';
import { builtinRules } from '../src/rules/index.js';

const readme = readFileSync('README.md', 'utf8');

describe('README', () => {
  it('has an up to date rules table (run `npm run docs` to refresh it)', () => {
    expect(injectRulesTable(readme, builtinRules)).toBe(readme);
  });

  it('states the right number of rules in the roadmap', () => {
    expect(readme).toContain(`${builtinRules.length} rules`);
  });

  it('lists every rule id', () => {
    for (const r of builtinRules) expect(rulesTable(builtinRules)).toContain(`\`${r.id}\``);
  });

  it('uses no em or en dashes', () => {
    expect(readme).not.toMatch(/[\u2013\u2014]/);
  });
});

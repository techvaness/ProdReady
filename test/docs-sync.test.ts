import { existsSync, readFileSync } from 'node:fs';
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

describe('README icons', () => {
  it('uses SVG icons instead of emoji', () => {
    expect(readme).not.toMatch(/\p{Extended_Pictographic}/u);
  });

  it('only references icons that exist', () => {
    for (const [, file] of readme.matchAll(/src="(assets\/[^"]+)"/g))
      expect(existsSync(file as string), file).toBe(true);
  });
});

describe('README commands', () => {
  it('use the published npm package name', () => {
    const { name } = JSON.parse(readFileSync('package.json', 'utf8')) as { name: string };
    expect(readme).toContain(`npx ${name}`);
    expect(readme).not.toMatch(/npx prodready(?!-cli)/);
  });
});

describe('schema.json', () => {
  it('is up to date (run `npm run docs` to refresh it)', async () => {
    const { configSchema } = await import('../src/docs.js');
    expect(readFileSync('schema.json', 'utf8')).toBe(configSchema(builtinRules));
  });
});

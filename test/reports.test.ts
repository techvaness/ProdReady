import { describe, expect, it } from 'vitest';
import { scan } from '../src/engine.js';
import { html } from '../src/reporters/html.js';
import { sarif } from '../src/reporters/sarif.js';
import type { Rule } from '../src/types.js';
import { makeRepo } from './helpers.js';

const EVIL = '</script><script>alert(1)</script><img src=x onerror=alert(2)>';

const rules: Rule[] = [
  {
    id: 'security/demo',
    area: 'security',
    title: 'Demo',
    description: 'demo',
    run: () => [{ status: 'FAIL', message: `Bad thing ${EVIL}.`, fix: 'Fix it.', file: 'src/a.ts', line: 7 }],
  },
  { id: 'ci/present', area: 'ci', title: 'CI', description: 'ci', run: () => [{ status: 'WARN', message: 'No CI.' }] },
  { id: 'docs/readme', area: 'docs', title: 'R', description: 'r', run: () => [{ status: 'PASS', message: 'ok' }] },
  {
    id: 'tests/unit',
    area: 'tests',
    title: 'U',
    description: 'u',
    run: () => [{ status: 'WARN', message: 'thin', file: 'apps/web' }],
  },
];

function result() {
  const root = makeRepo({ 'src/a.ts': '', 'README.md': '# x', 'apps/web/package.json': '{}' });
  return scan(root, { rules, config: {} });
}

describe('sarif', () => {
  it('is SARIF 2.1.0 with WARN and FAIL as results', () => {
    const doc = JSON.parse(sarif(result()));
    expect(doc.version).toBe('2.1.0');
    const results = doc.runs[0].results;
    expect(results.map((r: { ruleId: string; level: string }) => [r.ruleId, r.level])).toEqual([
      ['security/demo', 'error'],
      ['ci/present', 'warning'],
      ['tests/unit', 'warning'],
    ]);
  });

  it('points at the file and line, and gives every result a file GitHub can show', () => {
    const results = JSON.parse(sarif(result())).runs[0].results;
    expect(results[0].locations[0].physicalLocation).toEqual({
      artifactLocation: { uri: 'src/a.ts' },
      region: { startLine: 7 },
    });
    expect(results[1].locations[0].physicalLocation.artifactLocation.uri).toBe('README.md');
    expect(results[2].locations[0].physicalLocation.artifactLocation.uri).toBe('apps/web/package.json');
  });

  it('has stable fingerprints and lists every built-in rule', () => {
    const doc = JSON.parse(sarif(result()));
    expect(doc.runs[0].results[0].partialFingerprints['prodready/v1']).toMatch(/^[0-9a-f]{16}$/);
    expect(doc.runs[0].tool.driver.rules.some((r: { id: string }) => r.id === 'security/committed-secrets')).toBe(true);
  });
});

describe('html', () => {
  const page = () => html(result());

  it('is one self-contained page with a strict CSP', () => {
    const p = page();
    expect(p.startsWith('<!doctype html>')).toBe(true);
    expect(p).toContain("default-src 'none'");
    expect(p).not.toMatch(/(src|href)=["']https?:/);
  });

  it('never lets finding text break out of the data block', () => {
    const p = page();
    expect(p).not.toContain(EVIL);
    expect(p).not.toContain('<script>alert(1)');
    expect(p.match(/<\/script>/g)).toHaveLength(2); // the data block and the app script, nothing injected
    const data = p.slice(p.indexOf('id="data">') + 10, p.indexOf('</script>'));
    expect(JSON.parse(data).findings[0].message).toContain(EVIL);
  });

  it('renders with textContent only', () => {
    expect(page()).not.toMatch(/innerHTML|insertAdjacentHTML|document\.write|eval\(/);
  });

  it('uses no em or en dashes', () => {
    expect(page()).not.toMatch(/[\u2013\u2014]/);
  });
});

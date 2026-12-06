// Security audit regressions (docs/security-audit.md): repository data must not reach a terminal or a pull
// request comment as anything but text. Each test failed before its fix.
import { describe, expect, it } from 'vitest';
import { scan } from '../src/engine.js';
import { markdown } from '../src/reporters/markdown.js';
import type { Rule } from '../src/types.js';
import { makeRepo } from './helpers.js';

const ESC = String.fromCharCode(27);
const BEL = String.fromCharCode(7);

/** C0 controls other than tab and newline, DEL, and C1 controls. */
const hasControl = (s = '') =>
  [...s].some((c) => {
    const n = c.charCodeAt(0);
    return (n < 32 && n !== 9 && n !== 10) || (n >= 127 && n <= 159);
  });

function scanWith(check: { message: string; fix?: string; file?: string }) {
  const rule: Rule = {
    id: 'security/demo',
    area: 'security',
    title: 'Demo',
    description: 'demo',
    run: () => [{ status: 'FAIL', ...check }],
  };
  return scan(makeRepo({ 'README.md': '# x' }), { rules: [rule], config: {} });
}

describe('PR-08: no terminal control characters from repository data', () => {
  it('strips control characters from messages, fixes and file names', () => {
    const evil = `src/a${ESC}]0;pwned${BEL}${ESC}[2J.ts`;
    const r = scanWith({ message: `Shell command built from a string in ${evil}.`, fix: `x${ESC}[31m`, file: evil });
    const f = r.findings[0]!;
    for (const s of [f.message, f.fix, f.file]) expect(hasControl(s)).toBe(false);
    expect(f.file).toBe('src/a?]0;pwned??[2J.ts');
  });
});

describe('PR-04: no Markdown or HTML injection in the PR comment', () => {
  const md = (file: string) =>
    markdown(scanWith({ message: `AWS access key in ${file}.`, fix: 'Rotate it.', file }))
      .split('\n')
      .find((l) => l.includes('security/demo'))!;

  it('neutralises links, images, HTML and @mentions in file names', () => {
    const row = md(
      'src/a ![t](https://attacker.example/p.png) [Approve](https://attacker.example) <img src=x> @octocat.ts',
    );
    // The message cell is prose and must be inert. The location after it is a code span, where nothing renders.
    const [message, location] = row.split(' (`');
    expect(message).not.toMatch(/(?<!\\)\[Approve(?<!\\)\]\(/);
    expect(message).not.toMatch(/(?<!\\)!(?<!\\)\[t/);
    expect(message).not.toContain('<img');
    expect(message).not.toContain('@octocat');
    expect(message).not.toContain('https://'); // GitHub autolinks bare URLs
    expect(location).toMatch(/`\) \| Rotate it\. \|$/);
  });

  it('keeps the location inside its code span even when the name has backticks', () => {
    const row = md('src/a`b``c.ts');
    expect(row).toContain('(``` src/a`b``c.ts ```)');
  });

  it('leaves ordinary findings readable (positive control)', () => {
    expect(md('src/a.ts')).toContain('AWS access key in src/a.ts.');
  });
});

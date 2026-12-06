// Security audit regression PR-06 (docs/security-audit.md): the job that can publish to npm runs only pinned code.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const release = readFileSync('.github/workflows/release.yml', 'utf8');

describe('release workflow (holds id-token: write)', () => {
  it('pins every action to a full commit SHA', () => {
    const uses = [...release.matchAll(/uses:\s*(\S+)/g)].map((m) => m[1] as string);
    expect(uses.length).toBeGreaterThan(0);
    for (const u of uses) expect(u).toMatch(/@[0-9a-f]{40}$/);
  });

  it('installs no tool at a moving version', () => {
    expect(release).not.toMatch(/@latest\b/);
  });

  it('keeps the least-privilege defaults it already had (positive control)', () => {
    expect(release).toMatch(/^permissions:\n {2}contents: read$/m);
    expect(release).toContain("tags: ['v*.*.*']");
  });
});

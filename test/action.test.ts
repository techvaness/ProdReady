import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const action = readFileSync('action.yml', 'utf8');

/** The text of every `run: |` block, which is what the shell executes. */
function runBlocks(yaml: string): string[] {
  const blocks: string[] = [];
  const lines = yaml.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const m = /^(\s*)run: \|/.exec(lines[i] as string);
    if (!m) continue;
    const indent = (m[1] as string).length;
    const body: string[] = [];
    for (i++; i < lines.length && (lines[i] === '' || /^\s*/.exec(lines[i] as string)![0].length > indent); i++) {
      body.push(lines[i] as string);
    }
    i--;
    blocks.push(body.join('\n'));
  }
  return blocks;
}

describe('action.yml', () => {
  it('is a composite action with the documented inputs and outputs', () => {
    expect(action).toContain('using: composite');
    for (const input of ['path', 'fail-on', 'comment', 'changed', 'sarif', 'version', 'github-token']) {
      expect(action).toMatch(new RegExp(`^  ${input}:`, 'm'));
    }
    for (const output of ['score', 'grade', 'sarif-file']) expect(action).toMatch(new RegExp(`^  ${output}:`, 'm'));
  });

  it('never interpolates expressions inside shell scripts (script injection)', () => {
    const blocks = runBlocks(action);
    expect(blocks.length).toBeGreaterThan(0);
    for (const b of blocks) expect(b).not.toContain('${{');
  });

  it('runs the published package and keeps one sticky comment', () => {
    expect(action).toContain('prodready-cli@$PR_VERSION');
    expect(action).toContain('<!-- prodready -->');
    expect(action).toContain('-X PATCH');
  });
});

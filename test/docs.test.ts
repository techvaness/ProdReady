import { describe, expect, it } from 'vitest';
import { docsLicense, docsReadme } from '../src/rules/docs.js';
import { makeRepo, statuses } from './helpers.js';

describe('docs/readme', () => {
  it('warns when missing or nearly empty', () => {
    expect(statuses(docsReadme, makeRepo({}))).toEqual(['WARN']);
    expect(statuses(docsReadme, makeRepo({ 'README.md': '# app' }))).toEqual(['WARN']);
  });

  it('passes a real README in any case', () => {
    expect(statuses(docsReadme, makeRepo({ 'readme.md': 'x'.repeat(300) }))).toEqual(['PASS']);
  });
});

describe('docs/license', () => {
  it('passes with a LICENSE file', () => {
    expect(statuses(docsLicense, makeRepo({ LICENSE: 'MIT' }))).toEqual(['PASS']);
  });

  it('notes a missing license, but not for private packages', () => {
    expect(statuses(docsLicense, makeRepo({}))).toEqual(['INFO']);
    expect(statuses(docsLicense, makeRepo({ 'package.json': '{"private": true}' }))).toEqual([]);
  });
});

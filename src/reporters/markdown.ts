import { AREAS, type ScanResult, type Status } from '../types.js';

const EMOJI: Record<Status, string> = { FAIL: '🔴', WARN: '🟡', INFO: '🔵', PASS: '🟢' };

const WORD_JOINER = String.fromCharCode(0x2060);

/**
 * Makes finding text inert in a GitHub comment or job summary. Messages embed repository data such as file
 * names, which a pull request author controls: without this, a crafted name could add links, images, HTML or
 * @mentions to a comment posted by the repository's own bot. Code spans written by the rules still render.
 */
function escape(text: string): string {
  return text
    .replace(/\n/g, ' ')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/[[\]|]/g, (c) => `\\${c}`)
    .replace(/@/g, `@${WORD_JOINER}`)
    .replace(/:\/\//g, `:${WORD_JOINER}//`) // no autolinked URLs
    .replace(/\bwww\./gi, (w) => `${w.slice(0, 3)}${WORD_JOINER}.`);
}

/** A code span that a backtick inside the text cannot close early (CommonMark: use a longer fence). */
function code(text: string): string {
  const longest = Math.max(0, ...(text.match(/`+/g) ?? []).map((run) => run.length));
  const fence = '`'.repeat(longest + 1);
  const body = text.replace(/\|/g, '\\|');
  return longest ? `${fence} ${body} ${fence}` : `${fence}${body}${fence}`;
}

/** Markdown report for pull request comments and job summaries. */
export function markdown(result: ScanResult): string {
  const out: string[] = [];
  out.push(`## prodready: ${result.score}/100 (grade ${result.grade})`);
  out.push('');
  out.push('| Area | Score | Fail | Warn | Pass |');
  out.push('| :-- | --: | --: | --: | --: |');
  for (const a of result.areas) {
    if (a.score === null) continue;
    out.push(`| ${a.area} | ${a.score} | ${a.fail} | ${a.warn} | ${a.pass} |`);
  }
  const issues = result.findings.filter((f) => (f.status === 'FAIL' || f.status === 'WARN') && !f.suppressed);
  out.push('');
  if (result.suppressed) {
    out.push(`_${result.suppressed} known or out-of-scope findings are suppressed (baseline or \`--changed\`)._`);
    out.push('');
  }
  if (!issues.length) {
    out.push(result.suppressed ? 'No new findings. 🎉' : 'All checks pass. 🎉');
    return out.join('\n');
  }
  out.push('<details open><summary><b>What to fix</b></summary>');
  out.push('');
  out.push('| | Rule | Finding | Fix |');
  out.push('| :-: | :-- | :-- | :-- |');
  for (const area of AREAS) {
    for (const f of issues.filter((i) => i.area === area)) {
      const where = f.file ? ` (${code(`${f.file}${f.line ? `:${f.line}` : ''}`)})` : '';
      out.push(`| ${EMOJI[f.status]} | \`${f.ruleId}\` | ${escape(f.message)}${where} | ${escape(f.fix ?? '')} |`);
    }
  }
  out.push('');
  out.push('</details>');
  return out.join('\n');
}

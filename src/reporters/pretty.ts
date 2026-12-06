import pc from 'picocolors';
import { plural } from '../text.js';
import { AREAS, type ScanResult, type Status } from '../types.js';

const ICON: Record<Status, string> = { FAIL: '✖', WARN: '▲', INFO: 'ℹ', PASS: '✔' };
const ORDER: Record<Status, number> = { FAIL: 0, WARN: 1, INFO: 2, PASS: 3 };

function paint(status: Status, text: string): string {
  if (status === 'FAIL') return pc.red(text);
  if (status === 'WARN') return pc.yellow(text);
  if (status === 'PASS') return pc.green(text);
  return pc.cyan(text);
}

export function bar(score: number, width = 20): string {
  const full = Math.round((score / 100) * width);
  return '█'.repeat(full) + '░'.repeat(width - full);
}

function scoreColor(n: number): (s: string) => string {
  return n >= 75 ? pc.green : n >= 50 ? pc.yellow : pc.red;
}

/** Human-readable terminal report. Passing checks are hidden unless `verbose`. */
export function pretty(result: ScanResult, verbose = false): string {
  const out: string[] = [];
  const c = scoreColor(result.score);
  out.push('');
  out.push(`  ${pc.bold('prodready')} ${pc.dim(`v${result.version}`)}  ${pc.dim(result.root)}`);
  out.push('');
  out.push(`  ${c(bar(result.score))}  ${pc.bold(c(`${result.score}/100`))}  grade ${pc.bold(c(result.grade))}`);
  out.push('');
  for (const area of AREAS) {
    const s = result.areas.find((a) => a.area === area);
    const items = result.findings
      .filter((f) => f.area === area && (verbose || (f.status !== 'PASS' && !f.suppressed)))
      .sort((a, b) => ORDER[a.status] - ORDER[b.status]);
    if (!s || s.score === null) continue;
    const head = `  ${pc.bold(area.padEnd(14))}${scoreColor(s.score)(bar(s.score, 10))} ${String(s.score).padStart(3)}`;
    out.push(head + (items.length ? '' : pc.dim('  all checks pass')));
    for (const f of items) {
      const where = f.file && !f.message.includes(f.file) ? pc.dim(`  ${f.file}${f.line ? `:${f.line}` : ''}`) : '';
      const tag = f.suppressed ? pc.dim(f.suppressed === 'baseline' ? '  (baseline)' : '  (unchanged file)') : '';
      out.push(`    ${paint(f.status, `${ICON[f.status]} ${f.status.padEnd(4)}`)} ${f.message}${where}${tag}`);
      if (f.fix && f.status !== 'PASS' && !f.suppressed) out.push(`           ${pc.dim(`fix: ${f.fix}`)}`);
    }
    out.push('');
  }
  const { FAIL, WARN, PASS } = result.counts;
  out.push(
    `  ${pc.red(`${FAIL} failed`)} ${pc.dim('·')} ${pc.yellow(plural(WARN, 'warning'))} ${pc.dim('·')} ${pc.green(`${PASS} passed`)}` +
      (result.suppressed ? ` ${pc.dim('·')} ${pc.dim(`${result.suppressed} suppressed (-v to show)`)}` : '') +
      pc.dim('   leads, not verdicts: check the code before acting'),
  );
  out.push('');
  return out.join('\n');
}

#!/usr/bin/env node
import { existsSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { Command, Option } from 'commander';
import { BASELINE_FILE, BaselineError, writeBaseline } from './baseline.js';
import { CONFIG_FILE, ConfigError, starterConfig } from './config.js';
import { ScanError, VERSION, exitCode, scan, type FailOn } from './engine.js';
import { json } from './reporters/json.js';
import { markdown } from './reporters/markdown.js';
import { html } from './reporters/html.js';
import { pretty } from './reporters/pretty.js';
import { sarif } from './reporters/sarif.js';
import { builtinRules } from './rules/index.js';
import type { ScanResult } from './types.js';

interface ScanFlags {
  format: string;
  json?: boolean;
  failOn: FailOn;
  verbose?: boolean;
  listRules?: boolean;
  baseline: boolean;
  updateBaseline?: boolean;
  changed?: boolean | string;
  output?: string;
}

/** Prints a user error and exits with 2, the usage error code. */
function usageError(message: string): void {
  process.stderr.write(`prodready: ${message}\n`);
  process.exitCode = 2;
}

function runScan(dir: string, opts: ScanFlags): void {
  if (opts.listRules) {
    for (const r of builtinRules) process.stdout.write(`${r.id.padEnd(36)} ${r.title}\n`);
    return;
  }
  let result: ScanResult;
  try {
    if (opts.updateBaseline) {
      const fresh = scan(dir, { baseline: false });
      const n = writeBaseline(fresh.root, fresh.findings);
      process.stdout.write(
        `Recorded ${n} known findings in ${BASELINE_FILE}. They no longer fail the build; new ones still do.\n`,
      );
      return;
    }
    result = scan(dir, { baseline: opts.baseline, changed: opts.changed });
  } catch (e) {
    if (e instanceof ScanError || e instanceof ConfigError || e instanceof BaselineError) return usageError(e.message);
    throw e;
  }
  const format = opts.json ? 'json' : opts.format;
  const render = { json, markdown, sarif, html } as Record<string, (r: ScanResult) => string>;
  const text = render[format]?.(result) ?? pretty(result, opts.verbose);
  if (opts.output) {
    writeFileSync(opts.output, `${text}\n`);
    process.stdout.write(
      `prodready: ${result.score}/100 (grade ${result.grade}), ${format} report written to ${opts.output}\n`,
    );
  } else {
    process.stdout.write(`${text}\n`);
  }
  process.exitCode = exitCode(result, opts.failOn);
}

function runInit(dir: string): void {
  const root = path.resolve(dir);
  if (!existsSync(root)) return usageError(`Not a directory: ${root}`);
  const file = path.join(root, CONFIG_FILE);
  if (existsSync(file)) {
    process.stdout.write(`${CONFIG_FILE} already exists; nothing changed.\n`);
    return;
  }
  writeFileSync(file, starterConfig());
  process.stdout.write(
    `Created ${CONFIG_FILE}.\n\n` +
      '  "rules":  turn a rule "off", or set it to "warn" or "fail"\n' +
      '  "ignore": globs of files to leave out, for example "src/generated" or "*.min.js"\n\n' +
      'Run `prodready --list-rules` to see every rule id.\n',
  );
}

const program = new Command()
  .name('prodready')
  .description('Score how ready a repository is for production.')
  .version(VERSION);

program
  .command('scan [path]', { isDefault: true })
  .description('scan a repository (the default command)')
  .addOption(
    new Option('-f, --format <format>', 'output format')
      .choices(['pretty', 'json', 'markdown', 'sarif', 'html'])
      .default('pretty'),
  )
  .option('--json', 'shorthand for --format json')
  .option('-o, --output <file>', 'write the report to a file instead of the terminal')
  .addOption(
    new Option('--fail-on <level>', 'exit with 1 when a finding is at or above this level')
      .choices(['fail', 'warn', 'never'])
      .default('fail'),
  )
  .option('-v, --verbose', 'show passing checks too')
  .option('--list-rules', 'list every rule and exit')
  .option('--changed [base]', 'only report findings in files changed since the merge-base with base (default: main)')
  .option('--no-baseline', `ignore ${BASELINE_FILE}`)
  .option('--update-baseline', `record the current findings as known in ${BASELINE_FILE}`)
  .action((dir: string | undefined, opts: ScanFlags) => runScan(dir ?? '.', opts));

program
  .command('init [path]')
  .description(`create a starter ${CONFIG_FILE}`)
  .action((dir: string | undefined) => runInit(dir ?? '.'));

program.exitOverride((err) => {
  process.exit(err.exitCode === 0 ? 0 : 2);
});
for (const cmd of program.commands) cmd.exitOverride((err) => process.exit(err.exitCode === 0 ? 0 : 2));

program.parse();

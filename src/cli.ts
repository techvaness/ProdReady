#!/usr/bin/env node
import { Command, Option } from 'commander';
import { ConfigError } from './config.js';
import { ScanError, VERSION, exitCode, scan, type FailOn } from './engine.js';
import { json } from './reporters/json.js';
import { markdown } from './reporters/markdown.js';
import { pretty } from './reporters/pretty.js';
import { builtinRules } from './rules/index.js';
import type { ScanResult } from './types.js';

const program = new Command()
  .name('prodready')
  .description('Score how ready a repository is for production.')
  .version(VERSION)
  .argument('[path]', 'repository to scan', '.')
  .addOption(
    new Option('-f, --format <format>', 'output format').choices(['pretty', 'json', 'markdown']).default('pretty'),
  )
  .option('--json', 'shorthand for --format json')
  .addOption(
    new Option('--fail-on <level>', 'exit with 1 when a finding is at or above this level')
      .choices(['fail', 'warn', 'never'])
      .default('fail'),
  )
  .option('-v, --verbose', 'show passing checks too')
  .option('--list-rules', 'list every rule and exit')
  .action(
    (dir: string, opts: { format: string; json?: boolean; failOn: FailOn; verbose?: boolean; listRules?: boolean }) => {
      if (opts.listRules) {
        for (const r of builtinRules) process.stdout.write(`${r.id.padEnd(32)} ${r.title}\n`);
        return;
      }
      let result: ScanResult;
      try {
        result = scan(dir);
      } catch (e) {
        if (e instanceof ScanError || e instanceof ConfigError) {
          process.stderr.write(`prodready: ${e.message}\n`);
          process.exitCode = 2;
          return;
        }
        throw e;
      }
      const format = opts.json ? 'json' : opts.format;
      const text =
        format === 'json' ? json(result) : format === 'markdown' ? markdown(result) : pretty(result, opts.verbose);
      process.stdout.write(`${text}\n`);
      process.exitCode = exitCode(result, opts.failOn);
    },
  );

program.exitOverride((err) => {
  process.exit(err.exitCode === 0 ? 0 : 2);
});

program.parse();

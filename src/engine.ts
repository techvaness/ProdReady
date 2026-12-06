import { createRequire } from 'node:module';
import { existsSync, statSync } from 'node:fs';
import path from 'node:path';
import { loadConfig } from './config.js';
import { RepoContext } from './context.js';
import { builtinRules } from './rules/index.js';
import { score } from './score.js';
import type { Config, Finding, Rule, ScanResult, Status } from './types.js';

const pkg = createRequire(import.meta.url)('../package.json') as { version: string };
export const VERSION = pkg.version;

export interface ScanOptions {
  /** Overrides the config file in the repository. */
  config?: Config;
  /** Replaces the built-in rules (useful for tests and plugins). */
  rules?: Rule[];
}

export class ScanError extends Error {}

/** Scans a repository and returns every finding, the area scores and the overall score. */
export function scan(dir: string, options: ScanOptions = {}): ScanResult {
  const root = path.resolve(dir);
  if (!existsSync(root) || !statSync(root).isDirectory()) throw new ScanError(`Not a directory: ${root}`);
  const config = options.config ?? loadConfig(root);
  const rules = options.rules ?? builtinRules;
  const ctx = new RepoContext(root, { ignore: config.ignore });
  const findings: Finding[] = [];
  for (const rule of rules) {
    const setting = config.rules?.[rule.id];
    if (setting === 'off') continue;
    let checks;
    try {
      checks = rule.run(ctx);
    } catch (e) {
      checks = [{ status: 'INFO' as const, message: `Rule crashed: ${(e as Error).message}. Please report this.` }];
    }
    for (const c of checks) {
      let status = c.status;
      if (setting === 'warn' && status === 'FAIL') status = 'WARN';
      if (setting === 'fail' && status === 'WARN') status = 'FAIL';
      findings.push({ ...c, status, ruleId: rule.id, area: rule.area });
    }
  }
  const counts: Record<Status, number> = { FAIL: 0, WARN: 0, INFO: 0, PASS: 0 };
  for (const f of findings) counts[f.status]++;
  return { root, version: VERSION, findings, counts, ...score(findings) };
}

export type FailOn = 'fail' | 'warn' | 'never';

/** 0: nothing at or above the threshold, 1: findings at or above it. (2, a usage error, is the CLI's.) */
export function exitCode(result: ScanResult, failOn: FailOn): number {
  if (failOn === 'never') return 0;
  if (result.counts.FAIL) return 1;
  if (failOn === 'warn' && result.counts.WARN) return 1;
  return 0;
}

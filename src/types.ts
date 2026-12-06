import type { RepoContext } from './context.js';

/** Outcome of one check. Ordered from worst to best. */
export type Status = 'FAIL' | 'WARN' | 'INFO' | 'PASS';

/** The part of production readiness a rule looks at. */
export type Area = 'git' | 'ci' | 'tests' | 'observability' | 'security' | 'docs';

export const AREAS: readonly Area[] = ['git', 'ci', 'tests', 'observability', 'security', 'docs'];

/** What a rule returns: one line of evidence, and how to fix it when it is not a PASS. */
export interface Check {
  status: Status;
  message: string;
  fix?: string;
  /** Repository relative path (forward slashes) that the finding points at. */
  file?: string;
  line?: number;
}

/** A check after the engine has stamped it with the rule that produced it. */
export interface Finding extends Check {
  ruleId: string;
  area: Area;
  /**
   * Set when the finding is known (`baseline`) or outside the files changed on this branch (`unchanged`).
   * Suppressed findings still count in the score, but do not fail the build and are hidden by default.
   */
  suppressed?: 'baseline' | 'unchanged';
}

export interface Rule {
  /** Stable id, `area/name`, used in config files and reports. */
  id: string;
  area: Area;
  title: string;
  /** One or two sentences on why this matters in production. */
  description: string;
  /** Return an empty array when the rule does not apply to this repository. */
  run(ctx: RepoContext): Check[];
}

/** Per-rule setting in a config file. `warn` caps a FAIL at WARN, `fail` raises a WARN to FAIL. */
export type RuleSetting = 'off' | 'warn' | 'fail';

export interface Config {
  rules?: Record<string, RuleSetting>;
  /** Globs of files to leave out of the scan, for example generated code or vendored fixtures. */
  ignore?: string[];
}

export interface AreaScore {
  area: Area;
  score: number | null;
  fail: number;
  warn: number;
  pass: number;
}

export interface ScanResult {
  root: string;
  version: string;
  findings: Finding[];
  score: number;
  grade: 'A' | 'B' | 'C' | 'D' | 'F';
  areas: AreaScore[];
  /** Findings per status, not counting suppressed ones. */
  counts: Record<Status, number>;
  /** How many WARN and FAIL findings the baseline or --changed suppressed. */
  suppressed: number;
}

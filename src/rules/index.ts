import type { Rule } from '../types.js';
import { ciRules } from './ci.js';
import { codeSecurityRules } from './code-security.js';
import { docsRules } from './docs.js';
import { gitRules } from './git.js';
import { observabilityRules } from './observability.js';
import { securityRules } from './security.js';
import { testRules } from './tests.js';

/** Every built-in rule, in report order. */
export const builtinRules: Rule[] = [
  ...gitRules,
  ...ciRules,
  ...testRules,
  ...observabilityRules,
  ...securityRules,
  ...codeSecurityRules,
  ...docsRules,
];

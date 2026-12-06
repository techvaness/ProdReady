// Regenerates the rules table in README.md from the built rule metadata. Run: npm run docs
import { readFileSync, writeFileSync } from 'node:fs';
import { builtinRules, injectRulesTable } from '../dist/index.js';

const file = new URL('../README.md', import.meta.url);
writeFileSync(file, injectRulesTable(readFileSync(file, 'utf8'), builtinRules));
console.log(`README rules table: ${builtinRules.length} rules`);

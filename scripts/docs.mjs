// Regenerates the README rules table and schema.json from the built rule metadata. Run: npm run docs
import { readFileSync, writeFileSync } from 'node:fs';
import { builtinRules, configSchema, injectRulesTable } from '../dist/index.js';

const readme = new URL('../README.md', import.meta.url);
writeFileSync(readme, injectRulesTable(readFileSync(readme, 'utf8'), builtinRules));
writeFileSync(new URL('../schema.json', import.meta.url), configSchema(builtinRules));
console.log(`README rules table and schema.json: ${builtinRules.length} rules`);

// Copies the Lucide icons the README uses into assets/icons, coloured so they read on light and dark themes.
// Lucide is ISC licensed (https://lucide.dev); the license header stays in every file. Run: npm run assets
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const BLUE = '#2f81f7';
/** README icon name to Lucide icon and colour. */
const ICONS = {
  why: ['target', BLUE],
  'quick-start': ['zap', '#d29922'],
  checks: ['scan-search', BLUE],
  ci: ['workflow', BLUE],
  config: ['settings-2', BLUE],
  contribute: ['puzzle', '#a371f7'],
  contributors: ['heart', '#db61a2'],
  roadmap: ['map', BLUE],
  faq: ['message-circle-question-mark', BLUE],
  star: ['star', '#d29922'],
  license: ['scale', BLUE],
  options: ['book-open', BLUE],
  rules: ['list-checks', BLUE],
  scoring: ['calculator', BLUE],
  library: ['code', BLUE],
  example: ['eye', BLUE],
  ideas: ['lightbulb', '#d29922'],
  // One per area, matching the rules table.
  'area-git': ['git-branch', '#f0883e'],
  'area-ci': ['workflow', '#2f81f7'],
  'area-tests': ['flask-conical', '#a371f7'],
  'area-observability': ['activity', '#3fb950'],
  'area-security': ['shield-check', '#f85149'],
  'area-docs': ['book-open', '#8b949e'],
};
/** Small filled dots for grades and difficulty. */
const DOTS = { green: '#3fb950', yellow: '#d29922', orange: '#f0883e', red: '#f85149' };

const out = new URL('../assets/icons/', import.meta.url);
mkdirSync(out, { recursive: true });
for (const [name, [lucide, color]] of Object.entries(ICONS)) {
  const svg = readFileSync(new URL(`../node_modules/lucide-static/icons/${lucide}.svg`, import.meta.url), 'utf8')
    .replace('stroke="currentColor"', `stroke="${color}"`)
    .replace(/\s*class="[^"]*"/, '');
  writeFileSync(new URL(`${name}.svg`, out), svg);
}
for (const [name, color] of Object.entries(DOTS)) {
  writeFileSync(
    new URL(`dot-${name}.svg`, out),
    `<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 12 12"><circle cx="6" cy="6" r="5" fill="${color}"/></svg>\n`,
  );
}
console.log(`assets/icons: ${Object.keys(ICONS).length + Object.keys(DOTS).length} icons`);

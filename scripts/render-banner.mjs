// Draws the animated README banner in a dark and a light theme. Run: npm run assets
import { writeFileSync } from 'node:fs';

const THEMES = {
  dark: { bg1: '#0d1117', bg2: '#161b22', text: '#e6edf3', muted: '#8b949e', track: '#30363d', pill: '#21262d' },
  light: { bg1: '#ffffff', bg2: '#f6f8fa', text: '#1f2328', muted: '#59636e', track: '#d0d7de', pill: '#eaeef2' },
};
const AREAS = [
  ['git', 90],
  ['ci', 100],
  ['tests', 75],
  ['observability', 85],
  ['security', 100],
  ['docs', 100],
];
const SCORE = 92;
const R = 62;
const C = 2 * Math.PI * R;

function banner(t) {
  const bars = AREAS.map(([name, v], i) => {
    const x = 560 + (i % 2) * 165;
    const y = 92 + Math.floor(i / 2) * 44;
    const w = Math.round((v / 100) * 120);
    return `
    <text x="${x}" y="${y}" class="small">${name}</text>
    <rect x="${x}" y="${y + 8}" width="120" height="8" rx="4" fill="${t.track}"/>
    <rect x="${x}" y="${y + 8}" width="${w}" height="8" rx="4" fill="url(#g)" class="bar" style="animation-delay:${0.3 + i * 0.12}s"/>`;
  }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="260" viewBox="0 0 900 260" role="img" aria-label="prodready: score how ready your repository is for production">
  <style>
    .title { font: 800 52px system-ui, -apple-system, 'Segoe UI', sans-serif; fill: ${t.text}; letter-spacing: -1.5px; }
    .tag { font: 400 18px system-ui, -apple-system, 'Segoe UI', sans-serif; fill: ${t.muted}; }
    .small { font: 600 12px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; fill: ${t.muted}; }
    .cmd { font: 600 15px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; fill: ${t.text}; }
    .grade { font: 800 46px system-ui, -apple-system, 'Segoe UI', sans-serif; fill: ${t.text}; }
    .num { font: 600 13px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; fill: ${t.muted}; }
    .arc { stroke-dasharray: ${C.toFixed(1)}; stroke-dashoffset: ${C.toFixed(1)}; animation: fill 1.6s cubic-bezier(.2,.8,.2,1) .2s forwards; }
    .bar { transform-box: fill-box; transform-origin: left; transform: scaleX(0); animation: grow .9s cubic-bezier(.2,.8,.2,1) forwards; }
    .pop { opacity: 0; animation: pop .5s ease-out 1.4s forwards; }
    .cursor { animation: blink 1s steps(1) infinite; }
    @keyframes fill { to { stroke-dashoffset: ${(C * (1 - SCORE / 100)).toFixed(1)}; } }
    @keyframes grow { to { transform: scaleX(1); } }
    @keyframes pop { to { opacity: 1; } }
    @keyframes blink { 50% { opacity: 0; } }
    @media (prefers-reduced-motion: reduce) {
      .arc { animation: none; stroke-dashoffset: ${(C * (1 - SCORE / 100)).toFixed(1)}; }
      .bar { animation: none; transform: none; }
      .pop { animation: none; opacity: 1; }
      .cursor { animation: none; }
    }
  </style>
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${t.bg1}"/><stop offset="1" stop-color="${t.bg2}"/></linearGradient>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#f85149"/><stop offset=".45" stop-color="#d29922"/><stop offset="1" stop-color="#3fb950"/></linearGradient>
  </defs>
  <rect x=".5" y=".5" width="899" height="259" rx="16" fill="url(#bg)" stroke="${t.track}"/>
  <g transform="translate(110 130)">
    <circle r="${R}" fill="none" stroke="${t.track}" stroke-width="12"/>
    <circle r="${R}" fill="none" stroke="url(#g)" stroke-width="12" stroke-linecap="round" class="arc" transform="rotate(-90)"/>
    <text class="grade pop" text-anchor="middle" y="10">A</text>
    <text class="num pop" text-anchor="middle" y="34">${SCORE}/100</text>
  </g>
  <text x="205" y="112" class="title">prodready</text>
  <text x="207" y="144" class="tag">How ready is your repo for production?</text>
  <rect x="205" y="166" width="262" height="36" rx="8" fill="${t.pill}"/>
  <text x="221" y="189" class="cmd">$ npx prodready-cli<tspan class="cursor"> ▍</tspan></text>
  ${bars}
</svg>
`;
}

for (const [name, theme] of Object.entries(THEMES)) {
  writeFileSync(new URL(`../assets/banner-${name}.svg`, import.meta.url), banner(theme));
}
console.log('assets/banner-dark.svg, assets/banner-light.svg');

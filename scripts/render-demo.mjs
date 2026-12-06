// Renders assets/demo.svg, an animated terminal, from a REAL prodready run on a sample repository.
// The demo can never drift from what the tool prints. Run: npm run assets (after npm run build)
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

process.env.FORCE_COLOR = '1';
const COLORS = { 31: '#ff7b72', 32: '#3fb950', 33: '#d29922', 36: '#79c0ff' };
const FG = '#e6edf3';
const DIM = '#7d8590';
const { scan, pretty } = await import('../dist/index.js');

// A typical small API: tests in CI and a logger, but no error tracking and an ungated deploy.
const FILES = {
  'package.json': JSON.stringify({ name: 'acme-api', dependencies: { express: '5', pino: '9' } }),
  'package-lock.json': '{}',
  '.gitignore': 'node_modules\n.env\n',
  'README.md': `# acme-api\n\n${'How to run, test and deploy the API. '.repeat(8)}\n`,
  'src/server.ts': "app.get('/health', (_req, res) => res.json({ ok: true }));\n",
  'src/users.ts': 'export {};\n',
  'src/orders.ts': 'export {};\n',
  'src/payments.ts': 'export {};\n',
  'src/db.ts': 'export {};\n',
  'test/users.test.ts': 'export {};\n',
  '.github/workflows/ci.yml': 'on:\n  pull_request:\njobs:\n  test:\n    steps:\n      - run: npm test\n',
  '.github/workflows/deploy.yml':
    'name: Deploy\non:\n  push:\n    branches: [main]\njobs:\n  deploy:\n    steps:\n      - run: ./deploy.sh\n',
};

const root = mkdtempSync(path.join(tmpdir(), 'prodready-demo-'));
const remote = mkdtempSync(path.join(tmpdir(), 'prodready-demo-remote-'));
const git = (cwd, ...args) =>
  execFileSync(
    'git',
    ['-c', 'user.name=demo', '-c', 'user.email=demo@example.com', '-c', 'commit.gpgsign=false', ...args],
    {
      cwd,
      stdio: 'ignore',
    },
  );
try {
  for (const [rel, text] of Object.entries(FILES)) {
    mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
    writeFileSync(path.join(root, rel), text);
  }
  git(remote, 'init', '-q', '--bare');
  git(root, 'init', '-q', '-b', 'main');
  git(root, 'add', '-A');
  git(root, 'commit', '-q', '-m', 'init');
  git(root, 'remote', 'add', 'origin', remote);
  git(root, 'push', '-q', 'origin', 'main');
  const result = { ...scan(root), root: '~/code/acme-api' };
  writeFileSync(new URL('../assets/demo.svg', import.meta.url), terminal(pretty(result)));
  console.log(`assets/demo.svg (score ${result.score})`);
} finally {
  rmSync(root, { recursive: true, force: true });
  rmSync(remote, { recursive: true, force: true });
}

// ---------------------------------------------------------------- ANSI to SVG

function esc(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/** Splits one line of ANSI text into styled runs. */
/* eslint-disable no-control-regex -- parsing ANSI escape codes is the point */
function runs(line) {
  const out = [];
  let color = FG;
  let bold = false;
  let dim = false;
  for (const part of line.split(/(\x1b\[[0-9;]*m)/)) {
    const m = /^\x1b\[([0-9;]*)m$/.exec(part);
    if (!m) {
      // Block characters keep their width in SVG fonts; the light shade does not, so draw the track as dark blocks.
      for (const piece of part.split(/(░+)/)) {
        if (!piece) continue;
        if (piece.startsWith('░')) out.push({ text: '█'.repeat(piece.length), color: '#30363d', bold: false });
        else out.push({ text: piece, color: dim ? DIM : color, bold });
      }
      continue;
    }
    for (const code of m[1].split(';').map(Number)) {
      if (code === 0) [color, bold, dim] = [FG, false, false];
      else if (code === 1) bold = true;
      else if (code === 2) dim = true;
      else if (code === 22) [bold, dim] = [false, false];
      else if (code === 39) color = FG;
      else if (COLORS[code]) color = COLORS[code];
    }
  }
  return out;
}

function terminal(text) {
  const lines = text.replace(/\n+$/, '').split('\n');
  const LH = 21;
  const TOP = 78;
  const width = 1000;
  const height = TOP + lines.length * LH + 18;
  const body = lines
    .map((line, i) => {
      const spans = runs(line)
        .map((r) => `<tspan fill="${r.color}"${r.bold ? ' font-weight="700"' : ''}>${esc(r.text)}</tspan>`)
        .join('');
      return `<text x="24" y="${TOP + i * LH}" class="l" style="animation-delay:${(1.5 + i * 0.07).toFixed(2)}s">${spans}</text>`;
    })
    .join('\n  ');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="prodready scanning a sample repository and printing a score with fixes">
  <style>
    text { font: 14px ui-monospace, SFMono-Regular, Menlo, Consolas, 'Liberation Mono', monospace; white-space: pre; }
    .l { opacity: 0; animation: in .25s ease-out forwards; }
    .typed { clip-path: inset(0 100% 0 0); animation: type 1s steps(17) .3s forwards; }
    @keyframes in { to { opacity: 1; } }
    @keyframes type { to { clip-path: inset(0 0 0 0); } }
    @media (prefers-reduced-motion: reduce) { .l, .typed { animation: none; opacity: 1; clip-path: none; } }
  </style>
  <rect width="${width}" height="${height}" rx="12" fill="#0d1117"/>
  <rect width="${width}" height="36" rx="12" fill="#161b22"/>
  <rect y="24" width="${width}" height="12" fill="#161b22"/>
  <circle cx="22" cy="18" r="6" fill="#ff5f57"/><circle cx="42" cy="18" r="6" fill="#febc2e"/><circle cx="62" cy="18" r="6" fill="#28c840"/>
  <text x="${width / 2}" y="23" text-anchor="middle" fill="${DIM}" style="font-size:12px">~/code/acme-api</text>
  <text x="24" y="60"><tspan fill="#3fb950">$</tspan> <tspan fill="${FG}" class="typed">npx prodready-cli</tspan></text>
  ${body}
</svg>
`;
}

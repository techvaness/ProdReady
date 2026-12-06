import { builtinRules } from '../rules/index.js';
import type { ScanResult } from '../types.js';

/**
 * A single, self-contained, interactive HTML report: score gauge, area bars and a filterable, sortable
 * findings table. Nothing is fetched from the network.
 *
 * Findings come from scanned repositories, so they are untrusted: the data is embedded as JSON (with `<`
 * escaped) and every value is rendered with textContent, never innerHTML. A strict CSP backs this up.
 */
export function html(result: ScanResult): string {
  const titles = Object.fromEntries(builtinRules.map((r) => [r.id, r.title]));
  const data = {
    root: result.root,
    version: result.version,
    score: result.score,
    grade: result.grade,
    areas: result.areas,
    counts: result.counts,
    suppressed: result.suppressed,
    generated: new Date().toISOString(),
    findings: result.findings.map((f) => ({ ...f, title: titles[f.ruleId] ?? f.ruleId })),
  };
  const json = JSON.stringify(data).replace(/</g, '\\u003c');
  return TEMPLATE.replace('__DATA__', () => json);
}

const TEMPLATE = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:">
<title>prodready report</title>
<style>
  :root {
    --bg: #ffffff; --panel: #f6f8fa; --text: #1f2328; --muted: #59636e; --line: #d8dee4; --track: #e6eaef;
    --fail: #cf222e; --warn: #9a6700; --info: #0969da; --pass: #1a7f37; --accent: #0969da; --row: 48px;
    font-family: system-ui, -apple-system, 'Segoe UI', sans-serif;
  }
  @media (prefers-color-scheme: dark) {
    :root { --bg: #0d1117; --panel: #161b22; --text: #e6edf3; --muted: #8b949e; --line: #30363d; --track: #21262d;
      --fail: #ff7b72; --warn: #d29922; --info: #79c0ff; --pass: #3fb950; --accent: #2f81f7; }
  }
  * { box-sizing: border-box; }
  body { margin: 0; background: var(--bg); color: var(--text); font-size: 14px; line-height: 1.5; }
  main { max-width: 1180px; margin: 0 auto; padding: 32px 24px 64px; }
  h1 { font-size: 28px; margin: 0; letter-spacing: -0.5px; }
  .muted { color: var(--muted); }
  .mono { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 12.5px; }
  header { display: flex; gap: 32px; align-items: center; flex-wrap: wrap; margin-bottom: 28px; }
  .gauge { position: relative; width: 148px; height: 148px; flex: none; }
  .gauge svg { transform: rotate(-90deg); }
  .gauge .arc { transition: stroke-dashoffset 1.2s cubic-bezier(.2,.8,.2,1); }
  .gauge .center { position: absolute; inset: 0; display: grid; place-content: center; text-align: center; }
  .gauge .grade { font-size: 44px; font-weight: 800; line-height: 1; }
  .areas { display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 12px; margin: 0 0 28px; }
  .area { background: var(--panel); border: 1px solid var(--line); border-radius: 10px; padding: 12px 14px; }
  .area .top { display: flex; justify-content: space-between; font-weight: 600; }
  .area .num { font-variant-numeric: tabular-nums; }
  .bar { height: 8px; background: var(--track); border-radius: 4px; margin-top: 8px; overflow: hidden; }
  .bar span { display: block; height: 100%; border-radius: 4px; }
  .toolbar { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; margin-bottom: 12px; }
  .chip { border: 1px solid var(--line); background: var(--bg); color: var(--text); border-radius: 999px; padding: 4px 12px;
    font: inherit; cursor: pointer; font-variant-numeric: tabular-nums; }
  .chip[aria-pressed="true"] { border-color: var(--accent); box-shadow: inset 0 0 0 1px var(--accent); }
  .chip:focus-visible, select:focus-visible, input:focus-visible, th button:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
  select, input[type="search"] { font: inherit; color: var(--text); background: var(--bg); border: 1px solid var(--line);
    border-radius: 8px; padding: 5px 10px; }
  input[type="search"] { flex: 1; min-width: 180px; }
  .spacer { flex: 1; }
  .table-wrap { border: 1px solid var(--line); border-radius: 10px; overflow: auto; max-height: 70vh; }
  table { width: 100%; border-collapse: separate; border-spacing: 0; }
  th, td { text-align: left; padding: 0 12px; height: var(--row); border-bottom: 1px solid var(--line); vertical-align: middle; }
  td { padding-top: 8px; padding-bottom: 8px; }
  tbody tr:last-child td { border-bottom: 0; }
  thead th { position: sticky; top: 0; z-index: 2; background: var(--panel); font-weight: 600; font-size: 12.5px; white-space: nowrap; }
  th:first-child, td:first-child { position: sticky; left: 0; z-index: 1; background: var(--bg); }
  thead th:first-child { z-index: 3; background: var(--panel); }
  th button { all: unset; cursor: pointer; display: inline-flex; gap: 4px; align-items: center; }
  th .arrow { width: 10px; color: var(--accent); }
  tbody tr:hover td { background: var(--panel); }
  .status { font-weight: 700; font-size: 12px; letter-spacing: .3px; white-space: nowrap; }
  .status::before { content: ''; display: inline-block; width: 8px; height: 8px; border-radius: 50%; margin-right: 6px; background: currentColor; }
  .FAIL { color: var(--fail); } .WARN { color: var(--warn); } .INFO { color: var(--info); } .PASS { color: var(--pass); }
  td .mono { white-space: nowrap; }
  .loc { max-width: 260px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .fix { color: var(--muted); }
  .tag { font-size: 11px; border: 1px solid var(--line); border-radius: 4px; padding: 0 5px; margin-left: 6px; color: var(--muted); }
  .empty { padding: 40px; text-align: center; color: var(--muted); }
  footer { margin-top: 24px; color: var(--muted); font-size: 12.5px; }
  @media (max-width: 720px) {
    thead { display: none; }
    table, tbody, tr, td { display: block; }
    tr { border-bottom: 1px solid var(--line); padding: 10px 4px; }
    td { height: auto; border: 0; padding: 2px 12px; }
    td:first-child { position: static; }
    td[data-label]::before { content: attr(data-label) ': '; color: var(--muted); font-size: 12px; }
    .loc { max-width: none; white-space: normal; }
  }
  @media (prefers-reduced-motion: reduce) { .gauge .arc { transition: none; } }
</style>
</head>
<body>
<main>
  <header>
    <div class="gauge" aria-hidden="true">
      <svg width="148" height="148" viewBox="0 0 148 148">
        <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#f85149"/><stop offset=".45" stop-color="#d29922"/><stop offset="1" stop-color="#3fb950"/></linearGradient></defs>
        <circle cx="74" cy="74" r="62" fill="none" style="stroke:var(--track)" stroke-width="12"/>
        <circle id="arc" class="arc" cx="74" cy="74" r="62" fill="none" stroke="url(#g)" stroke-width="12" stroke-linecap="round" stroke-dasharray="389.6" stroke-dashoffset="389.6"/>
      </svg>
      <div class="center"><div class="grade" id="grade"></div><div class="mono muted" id="score"></div></div>
    </div>
    <div>
      <h1>prodready report</h1>
      <div class="mono muted" id="root"></div>
      <div class="muted" id="meta"></div>
    </div>
  </header>

  <section class="areas" id="areas" aria-label="Score per area"></section>

  <div class="toolbar" role="toolbar" aria-label="Filter findings">
    <span id="chips"></span>
    <select id="area" aria-label="Area"><option value="">All areas</option></select>
    <input id="q" type="search" placeholder="Search findings, rules or files" aria-label="Search">
    <span class="spacer"></span>
    <select id="density" aria-label="Row density">
      <option value="40px">Compact</option><option value="48px" selected>Comfortable</option><option value="56px">Spacious</option>
    </select>
  </div>

  <div class="table-wrap">
    <table>
      <caption class="muted" style="text-align:left;padding:8px 12px" id="caption"></caption>
      <thead><tr id="head"></tr></thead>
      <tbody id="rows"></tbody>
    </table>
    <div class="empty" id="empty" hidden>No findings match these filters.</div>
  </div>

  <footer>Leads, not verdicts: check the code before acting. Generated by prodready, which ran locally and uploaded nothing.</footer>
</main>
<script type="application/json" id="data">__DATA__</script>
<script>
(function () {
  var data = JSON.parse(document.getElementById('data').textContent);
  var ORDER = { FAIL: 0, WARN: 1, INFO: 2, PASS: 3 };
  var COLORS = { FAIL: 'var(--fail)', WARN: 'var(--warn)', INFO: 'var(--info)', PASS: 'var(--pass)' };
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function barColor(n) { return n >= 75 ? 'var(--pass)' : n >= 50 ? 'var(--warn)' : 'var(--fail)'; }

  document.getElementById('grade').textContent = data.grade;
  document.getElementById('grade').style.color = barColor(data.score);
  document.getElementById('score').textContent = data.score + '/100';
  document.getElementById('root').textContent = data.root;
  document.getElementById('meta').textContent = 'prodready v' + data.version + ' \\u00b7 ' + new Date(data.generated).toLocaleString() +
    (data.suppressed ? ' \\u00b7 ' + data.suppressed + ' suppressed by baseline or --changed' : '');
  requestAnimationFrame(function () {
    document.getElementById('arc').setAttribute('stroke-dashoffset', String(389.6 * (1 - data.score / 100)));
  });

  var areaSel = document.getElementById('area');
  data.areas.forEach(function (a) {
    if (a.score === null) return;
    var card = el('div', 'area');
    var top = el('div', 'top');
    top.append(el('span', '', a.area), el('span', 'num', String(a.score)));
    var bar = el('div', 'bar'); var fill = el('span'); fill.style.width = a.score + '%'; fill.style.background = barColor(a.score); bar.append(fill);
    var sub = el('div', 'muted num', a.fail + ' fail \\u00b7 ' + a.warn + ' warn \\u00b7 ' + a.pass + ' pass');
    card.append(top, bar, sub);
    document.getElementById('areas').append(card);
    var o = el('option', '', a.area); o.value = a.area; areaSel.append(o);
  });

  var active = { FAIL: true, WARN: true, INFO: true, PASS: false };
  var chips = document.getElementById('chips');
  ['FAIL', 'WARN', 'INFO', 'PASS'].forEach(function (s) {
    var n = data.findings.filter(function (f) { return f.status === s; }).length;
    var b = el('button', 'chip', s + ' ' + n);
    b.type = 'button'; b.style.color = COLORS[s]; b.setAttribute('aria-pressed', String(active[s]));
    b.addEventListener('click', function () { active[s] = !active[s]; b.setAttribute('aria-pressed', String(active[s])); render(); });
    chips.append(b, document.createTextNode(' '));
  });

  var COLS = [
    { key: 'status', label: 'Status', value: function (f) { return ORDER[f.status]; } },
    { key: 'area', label: 'Area', value: function (f) { return f.area; } },
    { key: 'rule', label: 'Rule', value: function (f) { return f.ruleId; } },
    { key: 'message', label: 'Finding', value: function (f) { return f.message; } },
    { key: 'loc', label: 'Location', value: function (f) { return f.file || '\\uffff'; } },
    { key: 'fix', label: 'Fix', value: function (f) { return f.fix || '\\uffff'; } }
  ];
  var sort = { key: 'status', dir: 1 };
  var head = document.getElementById('head');
  COLS.forEach(function (c) {
    var th = el('th'); th.scope = 'col';
    var b = el('button'); b.type = 'button';
    b.append(document.createTextNode(c.label), el('span', 'arrow'));
    b.addEventListener('click', function () { sort = { key: c.key, dir: sort.key === c.key ? -sort.dir : 1 }; render(); });
    th.append(b); th.dataset.key = c.key; head.append(th);
  });

  document.getElementById('q').addEventListener('input', render);
  areaSel.addEventListener('change', render);
  document.getElementById('density').addEventListener('change', function (e) {
    document.documentElement.style.setProperty('--row', e.target.value);
  });

  function cell(label, content, cls) {
    var td = el('td', cls || ''); td.dataset.label = label;
    if (content === null || content === undefined || content === '') td.textContent = '-';
    else if (typeof content === 'string') td.textContent = content;
    else td.append(content);
    return td;
  }

  function render() {
    var q = document.getElementById('q').value.trim().toLowerCase();
    var area = areaSel.value;
    var col = COLS.filter(function (c) { return c.key === sort.key; })[0];
    var rows = data.findings.filter(function (f) {
      if (!active[f.status] || (area && f.area !== area)) return false;
      if (!q) return true;
      return [f.message, f.ruleId, f.file || '', f.fix || '', f.title].join(' ').toLowerCase().indexOf(q) !== -1;
    }).sort(function (a, b) {
      var x = col.value(a), y = col.value(b);
      return (x < y ? -1 : x > y ? 1 : ORDER[a.status] - ORDER[b.status]) * sort.dir;
    });
    head.querySelectorAll('th').forEach(function (th) {
      var on = th.dataset.key === sort.key;
      th.setAttribute('aria-sort', on ? (sort.dir === 1 ? 'ascending' : 'descending') : 'none');
      th.querySelector('.arrow').textContent = on ? (sort.dir === 1 ? '\\u2191' : '\\u2193') : '';
    });
    var body = document.getElementById('rows');
    body.textContent = '';
    rows.forEach(function (f) {
      var tr = el('tr');
      var status = el('span', 'status ' + f.status, f.status);
      var finding = el('span', '', f.message);
      var wrap = el('span'); wrap.append(finding);
      if (f.suppressed) wrap.append(el('span', 'tag', f.suppressed === 'baseline' ? 'baseline' : 'unchanged file'));
      var loc = f.file ? f.file + (f.line ? ':' + f.line : '') : '';
      var locTd = cell('Location', loc, 'loc mono'); if (loc) locTd.title = loc;
      var rule = el('span', 'mono', f.ruleId); rule.title = f.title;
      tr.append(cell('Status', status), cell('Area', f.area), cell('Rule', rule), cell('Finding', wrap), locTd,
        cell('Fix', f.status === 'PASS' ? '' : f.fix, 'fix'));
      body.append(tr);
    });
    document.getElementById('empty').hidden = rows.length > 0;
    document.getElementById('caption').textContent = rows.length + ' of ' + data.findings.length + ' findings';
  }
  render();
})();
</script>
</body>
</html>
`;

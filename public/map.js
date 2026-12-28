// The page: loads the history, then connects the figure, the list, the chart and the controls.
import { createFigure } from './figure.js';
import { loader } from './load.js';
import { DAY, measure, prepare } from './numbers.js';

const $ = (id) => document.getElementById(id);
const el = (tag, text, cls) => { const e = document.createElement(tag); if (text != null) e.textContent = text; if (cls) e.className = cls; return e; };
const NAMES = { neck: 'Neck', traps: 'Traps', shoulders: 'Shoulders', chest: 'Chest', upper_back: 'Upper back', lats: 'Lats', lower_back: 'Lower back', biceps: 'Biceps', triceps: 'Triceps', forearms: 'Forearms', abdominals: 'Abs', glutes: 'Glutes', abductors: 'Outer hips', adductors: 'Inner thighs', quadriceps: 'Quads', hamstrings: 'Hamstrings', calves: 'Calves' };
const fmt = (n) => (n >= 10 || n === 0 ? Math.round(n) : n.toFixed(1)) + '';
const fmtDate = (d) => new Date((D.first + d) * DAY).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

let D, M, muscles, months, monthly, figure;
const periods = () => [['4 weeks', 28], ['3 months', 91], ['12 months', 365], ['All time', D.last + 1]];

/* ---------- colour: one hue, more sets = further from the background ---------- */
const STEPS = ['#cce3fd', '#9dc8f7', '#6aabf1', '#338ced', '#1b64be', '#0f4a96'], TOP = 18;
const dark = matchMedia('(prefers-color-scheme: dark)');
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const ramp = () => (dark.matches ? STEPS.toReversed() : STEPS);
const bin = (v) => Math.min(STEPS.length - 1, Math.floor(v / 3));
const colour = (v) => (v <= 0 ? null : ramp()[bin(v)]);

function paint() {
  const plain = rgb(dark.matches ? '#565656' : '#c9c9c7');
  figure?.paint(Array.from({ length: M }, (_, m) => (m && now?.rate[m] > 0 ? rgb(colour(now.rate[m])) : plain)));
  $('ramp').replaceChildren(...ramp().map((c) => { const i = el('i'); i.style.background = c; return i; }));
  $('ends').replaceChildren(...ramp().map((_, i) => el('span', i === STEPS.length - 1 ? `${i * 3}+` : i * 3)));
}
const BACK = new Set(['traps', 'upper_back', 'lats', 'lower_back', 'triceps', 'glutes', 'hamstrings', 'calves']);
const face = (m) => figure?.turnTo(BACK.has(muscles[m]) ? Math.PI + 0.35 : 0.35);

/* ---------- state ---------- */
const state = { mode: 'period', period: 1, month: 0, picked: 0, hot: 0 };
let now, before;
function slice() {
  if (state.mode === 'month') { const m = months[state.month], p = months[state.month - 1]; return { from: m.from, to: m.to, prev: p, label: m.name, prevLabel: p?.name }; }
  const [name, days] = periods()[state.period], from = Math.max(0, D.last - days + 1), pf = from - days;
  return { from, to: D.last, prev: pf >= 0 ? { from: pf, to: from - 1 } : null, label: name === 'All time' ? 'All time' : `Last ${name}`, prevLabel: `the ${name} before` };
}

function update() {
  const s = slice(); now = measure(D, s.from, s.to); before = s.prev && measure(D, s.prev.from, s.prev.to);
  $('sub').textContent = `${s.label}: ${fmtDate(s.from)} to ${fmtDate(s.to)}`;
  [...$('periods').children].forEach((b, i) => b.setAttribute('aria-pressed', state.mode === 'period' && state.period === i));
  $('month').value = state.month; $('monthName').textContent = state.mode === 'month' ? months[state.month].name : '';
  const stats = [[fmt(now.sessions / now.weeks), 'workouts a week'], [fmt(now.sets / now.weeks), 'sets a week'], [`${now.rate.filter((r, m) => m && r < 3).length} of ${M - 1}`, 'muscles under 3 sets']];
  $('stats').replaceChildren(...stats.map(([v, l]) => { const d = el('div'); d.append(el('b', v), el('span', l)); return d; }));
  const order = now.rate.map((r, m) => [r, m]).slice(1).sort((a, b) => b[0] - a[0]);
  if (!state.picked) state.picked = order[0][1];
  const top = Math.max(TOP, order[0][0]);
  order.forEach(([r, m]) => { const b = rows[m]; $('list').append(b.li); b.fill.style.width = `${(r / top) * 100}%`; b.fill.style.visibility = r ? '' : 'hidden'; b.n.textContent = fmt(r); });
  paint(); figure?.mark(state.hot, state.picked); detail(s);
}

const rows = [];
function pick(m, turn) { state.picked = m; if (turn) face(m); figure?.mark(state.hot, m); detail(slice()); }
function hover(m) { if (state.hot !== m) { state.hot = m; rows.forEach((r, i) => r?.button.classList.toggle('hot', i === m)); figure?.mark(m, state.picked); } }

function detail(s) {
  const m = state.picked, box = $('detail'), r = now.rate[m];
  rows.forEach((x, i) => x?.button.setAttribute('aria-pressed', i === m));
  const head = el('div', null, 'row'); head.append(el('h2', NAMES[muscles[m]]), el('span', s.label, 'small muted'));
  const big = el('p', fmt(r) + ' ', 'big'); big.append(el('small', 'sets a week'));
  const lines = [];
  if (before) { const d = r - before.rate[m]; lines.push(Math.abs(d) < 0.5 ? `About the same as ${s.prevLabel} (${fmt(before.rate[m])}).` : `${d > 0 ? 'Up' : 'Down'} from ${fmt(before.rate[m])} in ${s.prevLabel}.`); }
  const share = r ? now.main[m] / (now.main[m] + now.help[m]) : 0;
  if (r) lines.push(share > 0.995 ? 'All from exercises that target it.' : share < 0.005 ? 'All from helping in other exercises.' : `${Math.round(share * 100)}% from exercises that target it, the rest from helping out.`, `Last trained ${fmtDate(now.last[m])}.`);
  else lines.push('Not trained in this period.');
  const table = el('table'), top = [...now.ex[m]].sort((a, b) => b[1] - a[1]).slice(0, 5);
  if (top.length) {
    const h = el('tr'); h.append(el('th', 'Biggest contributors'), el('th', 'Sets')); table.append(h);
    for (const [e, n] of top) { const t = el('tr'); t.append(el('td', D.exercises[e].title), el('td', n % 1 ? n.toFixed(1) : n)); table.append(t); }
  }
  box.replaceChildren(head, big, el('p', lines.join(' '), 'small muted'), chart(m), table);
}

/* ---------- monthly line ---------- */
const NS = 'http://www.w3.org/2000/svg';
const S = (tag, at, text) => { const e = document.createElementNS(NS, tag); for (const k in at) e.setAttribute(k, at[k]); if (text != null) e.textContent = text; return e; };
function chart(m) {
  const w = 460, h = 130, l = 24, b = 20, t = 8, vals = monthly.map((x) => x.rate[m]), step = [2, 5, 10, 20].find((q) => Math.max(...vals) <= q * 3) ?? 30, max = Math.max(step, Math.ceil(Math.max(...vals) / step) * step);
  const gaps = Math.max(1, vals.length - 1), x = (i) => l + (i / gaps) * (w - l - 6), y = (v) => t + (1 - v / max) * (h - t - b);
  const svg = S('svg', { viewBox: `0 0 ${w} ${h}`, role: 'img', 'aria-label': `${NAMES[muscles[m]]}: sets per week by month since ${months[0].name}` });
  for (let v = 0; v <= max; v += step) svg.append(S('line', { x1: l, x2: w, y1: y(v), y2: y(v), stroke: 'var(--line)' }), S('text', { x: l - 6, y: y(v) + 4, 'text-anchor': 'end' }, v));
  const label = months.length > 30 ? (q) => q.name.startsWith('Jan') && q.name.slice(4) : (q, i) => i % Math.ceil(months.length / 5) === 0 && q.name;
  months.forEach((q, i) => { const text = label(q, i); if (text) svg.append(S('text', { x: x(i), y: h - 4, 'text-anchor': i ? 'middle' : 'start' }, text)); });
  svg.append(S('polyline', { points: vals.map((v, i) => `${x(i)},${y(v)}`).join(' '), fill: 'none', stroke: 'var(--bar)', 'stroke-width': 2, 'stroke-linejoin': 'round' }));
  if (state.mode === 'month' || vals.length === 1) svg.append(S('circle', { cx: x(vals.length === 1 ? 0 : state.month), cy: y(vals[vals.length === 1 ? 0 : state.month]), r: 5, fill: 'var(--bar)', stroke: 'var(--surface)', 'stroke-width': 2 }));
  const cross = S('line', { y1: t, y2: h - b, stroke: 'var(--muted)', visibility: 'hidden' }), dot = S('circle', { r: 4, fill: 'var(--bar)', stroke: 'var(--surface)', 'stroke-width': 2, visibility: 'hidden' }), area = S('rect', { x: l, y: 0, width: w - l, height: h, fill: 'transparent' });
  svg.append(cross, dot, area);
  const near = (e) => { const r = svg.getBoundingClientRect(); return Math.max(0, Math.min(vals.length - 1, Math.round((((e.clientX - r.left) / r.width) * w - l) / (w - l - 6) * gaps))); };
  area.onpointermove = (e) => { const i = near(e); cross.setAttribute('x1', x(i)); cross.setAttribute('x2', x(i)); dot.setAttribute('cx', x(i)); dot.setAttribute('cy', y(vals[i])); for (const q of [cross, dot]) q.setAttribute('visibility', 'visible'); tip(e, `${fmt(vals[i])} sets a week`, months[i].name); };
  area.onpointerleave = () => { for (const q of [cross, dot]) q.setAttribute('visibility', 'hidden'); tip(); };
  area.onclick = (e) => { stop(); tip(); Object.assign(state, { mode: 'month', month: near(e) }); update(); };
  return svg;
}
function tip(e, strong, rest) {
  const t = $('tip'); if (!e) { t.style.opacity = 0; return; }
  t.replaceChildren(el('b', strong), document.createTextNode(rest)); t.style.opacity = 1;
  t.style.left = `${Math.min(innerWidth - t.offsetWidth - 8, e.clientX + 14)}px`; t.style.top = `${Math.max(8, e.clientY - t.offsetHeight - 10)}px`;
}

function buildRows() {
  for (let m = 1; m < M; m++) {
    const li = el('li'), button = el('button'), track = el('span', null, 'track'), fill = el('i'), n = el('span', '', 'n');
    track.append(fill); button.append(el('span', NAMES[muscles[m]]), track, n); li.append(button);
    button.onclick = () => pick(m, true); button.onpointerenter = () => hover(m); button.onpointerleave = () => hover(0);
    rows[m] = { li, button, fill, n };
  }
}

/* ---------- time controls ---------- */
let timer = null;
function stop() { clearInterval(timer); timer = null; $('play').textContent = 'Play history'; }
['4 weeks', '3 months', '12 months', 'All time'].forEach((name, i) => { const b = el('button', name); b.onclick = () => { stop(); Object.assign(state, { mode: 'period', period: i }); update(); }; $('periods').append(b); });
$('month').oninput = (e) => { stop(); Object.assign(state, { mode: 'month', month: Number(e.target.value) }); update(); };
$('play').onclick = () => {
  if (timer) return stop();
  if (state.mode !== 'month' || state.month === months.length - 1) state.month = 0;
  state.mode = 'month'; $('play').textContent = 'Pause'; update();
  timer = setInterval(() => { if (state.month >= months.length - 1) return stop(); state.month++; update(); }, 650);
};
$('views').onclick = (e) => { if (e.target.dataset.a) figure?.turnTo(Number(e.target.dataset.a)); };

/* ---------- loading ---------- */
const { api, who } = document.body.dataset;
function show(history) {
  D = prepare(history.workouts, history.library, muscles); months = D.months; monthly = months.map((m) => measure(D, m.from, m.to));
  $('month').max = months.length - 1;
  if (state.mode === 'period') state.month = months.length - 1;
  // Someone coming back after a long break starts on a period that has something in it.
  if (!now) while (state.period < 3 && !measure(D, Math.max(0, D.last - periods()[state.period][1] + 1), D.last).sets) state.period++;
  for (const id of ['controls', 'stats', 'detail', 'all']) $(id).hidden = false;
  $('status').hidden = true; if ($('reload')) $('reload').hidden = false;
  $('notes').textContent = `How it counts: a working set gives 1 to the muscle the exercise targets and ½ to each muscle Hevy lists as helping. Warm-ups are left out. ${D.left ? `${D.left} sets, such as cardio and full-body exercises, have no single muscle, so they count in the totals but not on the body. ` : ''}The colour scale never changes, so periods can be compared. The figure is a general shape, not your measurements. ${D.workouts} ${D.workouts === 1 ? 'workout' : 'workouts'}.`;
  update();
}
function message(text, links = [], progress) {
  $('status').hidden = false; $('message').textContent = text;
  $('progress').hidden = progress == null;
  if (progress?.total) { $('progress').max = progress.total; $('progress').value = progress.done; } else $('progress').removeAttribute('value');
  $('status').querySelectorAll('a').forEach((a) => a.remove());
  for (const [label, href] of links) { const a = el('a', label); a.href = href; $('status').append(a); }
}
const TROUBLE = {
  'signed-out': ['Hevy ended this connection. Connect again to carry on.', [['Connect Hevy', '/login']]],
  busy: ['Hevy is limiting requests right now. Try again in a few minutes.', [['Try again', '']]],
  hevy: ['Hevy could not be reached.', [['Try again', '']]],
};
async function start() {
  const source = loader({
    api, who, get storage() { return localStorage; },
    say(p) {
      if (D) return;
      if (p.busy) message('Hevy is limiting requests, so this is waiting. It carries on by itself within 5 minutes.', [], {});
      else message(`Loading your workouts from Hevy: ${p.workouts} so far`, [], p);
    },
  });
  if ($('reload')) $('reload').onclick = () => { source.forget(); location.reload(); };
  const mesh = await (await fetch('/body.json')).json();
  muscles = mesh.muscles; M = muscles.length; buildRows();
  figure = createFigure($('body'), mesh, {
    dark, onPick: (m) => { if (D) pick(m); },
    onHover(m, e) { if (!D) return; hover(m); if (m) tip(e, `${fmt(now.rate[m])} sets a week`, NAMES[muscles[m]]); else tip(); },
  });
  if (!figure) $('body').replaceWith(el('p', 'This browser cannot show the 3D figure. The numbers are in the list.', 'card'));
  paint(); dark.onchange = () => (D ? update() : paint());
  const copy = source.kept();
  if (copy?.workouts.length) show(copy);
  try {
    const history = await source.load();
    if (history.workouts.some((w) => w.ex.length)) show(history);
    else { $('sub').textContent = 'Nothing to show yet'; message('There are no logged sets in this Hevy account yet. Log a workout in Hevy and come back.', [['See an example', '/example']]); }
  } catch (error) {
    if (!error.kind) console.error(error);
    const [text, links] = TROUBLE[error.kind] ?? TROUBLE.hevy;
    if (!D) $('sub').textContent = 'Not loaded';
    message(D ? `${text} This is the copy saved in this browser.` : text, links);
  }
}
start();

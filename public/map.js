// The page: loads the history, then connects the figure, the list, the chart and the controls.
import { drawCard, handOver } from './card.js';
import { createFigure } from './figure.js';
import { loader } from './load.js';
import { DAY, measure, prepare, restDays, yearEarlier } from './numbers.js';

const $ = (id) => document.getElementById(id);
const el = (tag, text, cls) => { const e = document.createElement(tag); if (text != null) e.textContent = text; if (cls) e.className = cls; return e; };
const NAMES = { neck: 'Neck', traps: 'Traps', shoulders: 'Shoulders', chest: 'Chest', upper_back: 'Upper back', lats: 'Lats', lower_back: 'Lower back', biceps: 'Biceps', triceps: 'Triceps', forearms: 'Forearms', abdominals: 'Abs', glutes: 'Glutes', abductors: 'Outer hips', adductors: 'Inner thighs', quadriceps: 'Quads', hamstrings: 'Hamstrings', calves: 'Calves' };
const fmt = (n) => { const r = Math.round(n * 10) / 10; return (r >= 10 || r === 0 ? Math.round(r) : r.toFixed(1)) + ''; };
/** Whether a target is met, judged on the number as it is shown. */
const met = (rate, n) => Number(fmt(rate)) >= n;
const fmtDate = (d) => new Date((D.first + d) * DAY).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

let D, M, muscles, months, monthly, figure;
const periods = () => [['4 weeks', 28], ['3 months', 91], ['12 months', 365], ['All time', D.last + 1]];

/* ---------- colour: one hue per measure, more = further from the background ---------- */
const dark = matchMedia('(prefers-color-scheme: dark)');
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const days = (n) => `${n} ${n === 1 ? 'day' : 'days'}`;
const METRICS = {
  sets: {
    name: 'Sets per week', steps: ['#cce3fd', '#9dc8f7', '#6aabf1', '#338ced', '#1b64be', '#0f4a96'], from: [0, 3, 6, 9, 12, 15],
    bar: ['#257de0', '#338ced'], shown: (v) => v > 0, short: fmt, unit: 'sets a week', say: (v) => `${fmt(v)} sets a week`, top: (all) => Math.max(18, ...all),
  },
  rest: {
    name: 'Days since trained', steps: ['#fbe0bd', '#f5bf80', '#e89a45', '#c97616', '#9c560b', '#6e3a05'], from: [0, 3, 7, 14, 30, 90],
    bar: ['#b5670f', '#e89a45'], shown: (v) => v != null, short: (v) => (v == null ? 'never' : `${v}`), unit: 'days since trained', say: (v) => (v == null ? 'Not trained yet' : `${days(v)} since trained`), top: (all) => Math.min(90, Math.max(14, ...all)),
  },
};
const metric = () => METRICS[state.metric];
const ramp = () => (dark.matches ? metric().steps.toReversed() : metric().steps);
const colour = (v) => ramp()[metric().from.findLastIndex((f) => v >= f)];
const labels = () => metric().from.map((v, i, all) => (i === all.length - 1 ? `${v}+` : v));
const tintsFor = (values) => Array.from({ length: M }, (_, m) => rgb(m && values && metric().shown(values[m]) ? colour(values[m]) : dark.matches ? '#565656' : '#c9c9c7'));

function paint() {
  if (state.compare !== 'off' && was) figure?.paint(tintsFor(was), tintsFor(is)); else figure?.paint(tintsFor(is));
  $('ramp').replaceChildren(...ramp().map((c) => { const i = el('i'); i.style.background = c; return i; }));
  $('ends').replaceChildren(...labels().map((l) => el('span', l)));
  $('keyName').textContent = metric().name;
  document.body.style.setProperty('--bar', metric().bar[dark.matches ? 1 : 0]);
}
const BACK = new Set(['traps', 'upper_back', 'lats', 'lower_back', 'triceps', 'glutes', 'hamstrings', 'calves']);
const face = (m) => figure?.turnTo(BACK.has(muscles[m]) ? Math.PI + 0.35 : 0.35);

/* ---------- state ---------- */
const state = { mode: 'period', period: 1, month: 0, picked: 0, hot: 0, metric: 'sets', compare: 'off' };
let now, before; // everything measured in the two periods
let is, was; // the numbers being shown for each muscle
function slice() {
  const year = state.compare === 'year';
  if (state.mode === 'month') { const m = months[state.month], p = months[state.month - (year ? 12 : 1)]; return { from: m.from, to: m.to, prev: p, label: m.name, prevLabel: p?.name, prevName: p?.name }; }
  const [name, length] = periods()[state.period], all = name === 'All time', from = Math.max(0, D.last - length + 1), pf = from - length;
  const prev = all ? null : year ? yearEarlier(from, D.last) : pf >= 0 ? { from: pf, to: from - 1 } : null;
  return { from, to: D.last, prev, label: all ? name : `Last ${name}`, prevLabel: year ? `the same ${name} a year earlier` : `the ${name} before`, prevName: prev && `${fmtDate(prev.from)} to ${fmtDate(prev.to)}` };
}

function update() {
  const s = slice(); now = measure(D, s.from, s.to); before = s.prev && measure(D, s.prev.from, s.prev.to);
  is = state.metric === 'sets' ? now.rate : restDays(D, s.to); was = s.prev && (state.metric === 'sets' ? before.rate : restDays(D, s.prev.to));
  $('sub').textContent = `${s.label}: ${fmtDate(s.from)} to ${fmtDate(s.to)}`;
  [...$('periods').children].forEach((b, i) => b.setAttribute('aria-pressed', state.mode === 'period' && state.period === i));
  [...$('metrics').children].forEach((b) => b.setAttribute('aria-pressed', b.dataset.m === state.metric));
  $('month').value = state.month; $('monthName').textContent = state.mode === 'month' ? months[state.month].name : '';
  $('pair').hidden = state.compare === 'off' || (!figure && !!s.prev);
  $('pair').replaceChildren(...(s.prev ? [el('span', s.prevName), el('span', s.label)] : [el('span', state.mode === 'period' && state.period === 3 ? 'All time has nothing earlier to compare with. Choose a shorter period.' : 'Your history does not go back far enough to compare this.')]));
  if (!state.picked) state.picked = now.rate.map((r, m) => [r, m]).slice(1).sort((a, b) => b[0] - a[0])[0][1];
  paint(); listing(); figure?.mark(state.hot, state.picked); detail(s);
}

const totals = () => {
  const aims = Object.entries(targets), hit = aims.filter(([name, n]) => met(now.rate[muscles.indexOf(name)], n)).length;
  return [[fmt(now.sessions / now.weeks), 'workouts a week'], [fmt(now.sets / now.weeks), 'sets a week'], aims.length ? [`${hit} of ${aims.length}`, 'at your target'] : [`${now.rate.filter((r, m) => m && r < 3).length} of ${M - 1}`, 'muscles under 3 sets']];
};
const ranked = () => is.map((v, m) => [v, m]).slice(1).sort((a, b) => (b[0] ?? Infinity) - (a[0] ?? Infinity) || a[1] - b[1]);

/** The totals and the list, which also change while a target is being typed. */
function listing() {
  $('stats').replaceChildren(...totals().map(([v, l]) => { const d = el('div'); d.append(el('b', v), el('span', l)); return d; }));
  const comparing = state.compare !== 'off' && was, aims = !comparing && state.metric === 'sets' && Object.keys(targets).length > 0;
  $('listName').textContent = metric().name.toLowerCase() + (comparing ? ', line = earlier' : aims ? ', line = your target' : '');
  const mark = (m) => (comparing ? was[m] : aims ? targets[muscles[m]] : null);
  const top = metric().top([...is, ...is.map((_, m) => mark(m) ?? 0)].map((v) => v ?? 0)), share = (v) => `${Math.min(1, v / top) * 100}%`;
  for (const [v, m] of ranked()) {
    const row = rows[m], line = mark(m);
    $('list').append(row.li);
    row.fill.style.width = share(v ?? 0); row.fill.style.visibility = v ? '' : 'hidden'; row.n.textContent = metric().short(v);
    row.mark.hidden = line == null; if (line != null) row.mark.style.left = share(line);
  }
}

/* ---------- weekly targets, kept in this browser only ---------- */
const TARGETS = 'body-map-targets';
let targets = {};
const savedTargets = () => { try { return JSON.parse(localStorage.getItem(TARGETS)) ?? {}; } catch { return {}; } };
function setTarget(m, value) {
  const n = Math.min(40, Math.round(Number(value)));
  if (n > 0) targets[muscles[m]] = n; else delete targets[muscles[m]];
  if (who) try { localStorage.setItem(TARGETS, JSON.stringify({ ...savedTargets(), [who]: targets })); } catch { /* lasts until the page closes */ }
}
function targetRow(m) {
  const row = el('div', null, 'target small'), label = el('label', 'Weekly target '), input = el('input'), note = el('span', '', 'muted');
  Object.assign(input, { type: 'number', min: 0, max: 40, step: 1, placeholder: 'none', inputMode: 'numeric', value: targets[muscles[m]] ?? '' });
  const tell = () => { const n = targets[muscles[m]]; note.textContent = !n ? 'sets' : met(now.rate[m], n) ? 'sets, reached' : `sets, ${fmt(n - now.rate[m])} short`; };
  input.oninput = () => { setTarget(m, input.value); tell(); listing(); };
  tell(); label.append(input); row.append(label, note);
  return row;
}

const rows = [];
function pick(m, turn) { state.picked = m; if (turn) face(m); figure?.mark(state.hot, m); detail(slice()); }
function hover(m) { if (state.hot !== m) { state.hot = m; rows.forEach((r, i) => r?.button.classList.toggle('hot', i === m)); figure?.mark(m, state.picked); } }

function detail(s) {
  const m = state.picked, box = $('detail'), r = now.rate[m];
  rows.forEach((x, i) => x?.button.setAttribute('aria-pressed', i === m));
  const head = el('div', null, 'row'); head.append(el('h2', NAMES[muscles[m]]), el('span', s.label, 'small muted'));
  const rest = state.metric === 'rest', never = rest && is[m] == null;
  const big = el('p', never ? 'Not trained yet' : metric().short(is[m]) + ' ', 'big'); if (!never) big.append(el('small', rest && is[m] === 1 ? 'day since trained' : metric().unit));
  const lines = rest && r ? [`${fmt(r)} sets a week.`] : [];
  if (before) { const d = r - before.rate[m]; lines.push(Math.abs(d) < 0.5 ? `About the same as ${s.prevLabel} (${fmt(before.rate[m])}).` : `${d > 0 ? 'Up' : 'Down'} from ${fmt(before.rate[m])} in ${s.prevLabel}.`); }
  const share = r ? now.main[m] / (now.main[m] + now.help[m]) : 0;
  if (r) lines.push(share > 0.995 ? 'All from exercises that target it.' : share < 0.005 ? 'All from helping in other exercises.' : `${Math.round(share * 100)}% from exercises that target it, the rest from helping out.`, `Last trained ${fmtDate(now.last[m])}.`);
  else lines.push('Not trained in this period.');
  const table = el('table'), top = [...now.ex[m]].sort((a, b) => b[1] - a[1]).slice(0, 5);
  if (top.length) {
    const h = el('tr'); h.append(el('th', 'Biggest contributors'), el('th', 'Sets')); table.append(h);
    for (const [e, n] of top) { const t = el('tr'); t.append(el('td', D.exercises[e].title), el('td', n % 1 ? n.toFixed(1) : n)); table.append(t); }
  }
  box.replaceChildren(head, big, el('p', lines.join(' '), 'small muted'), targetRow(m), chart(m), table);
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
  svg.append(S('polyline', { points: vals.map((v, i) => `${x(i)},${y(v)}`).join(' '), fill: 'none', stroke: 'var(--sets)', 'stroke-width': 2, 'stroke-linejoin': 'round' }));
  if (state.mode === 'month' || vals.length === 1) svg.append(S('circle', { cx: x(vals.length === 1 ? 0 : state.month), cy: y(vals[vals.length === 1 ? 0 : state.month]), r: 5, fill: 'var(--sets)', stroke: 'var(--surface)', 'stroke-width': 2 }));
  const cross = S('line', { y1: t, y2: h - b, stroke: 'var(--muted)', visibility: 'hidden' }), dot = S('circle', { r: 4, fill: 'var(--sets)', stroke: 'var(--surface)', 'stroke-width': 2, visibility: 'hidden' }), area = S('rect', { x: l, y: 0, width: w - l, height: h, fill: 'transparent' });
  svg.append(cross, dot, area);
  const near = (e) => { const r = svg.getBoundingClientRect(); return Math.max(0, Math.min(vals.length - 1, Math.round((((e.clientX - r.left) / r.width) * w - l) / (w - l - 6) * gaps))); };
  area.onpointermove = (e) => { const i = near(e); cross.setAttribute('x1', x(i)); cross.setAttribute('x2', x(i)); dot.setAttribute('cx', x(i)); dot.setAttribute('cy', y(vals[i])); for (const q of [cross, dot]) q.setAttribute('visibility', 'visible'); tip(e, `${fmt(vals[i])} sets a week`, months[i].name); };
  area.onpointerleave = () => { for (const q of [cross, dot]) q.setAttribute('visibility', 'hidden'); tip(); };
  area.onclick = (e) => { stop(); tip(); Object.assign(state, { mode: 'month', month: near(e) }); update(); };
  return svg;
}
const label = (m, e, earlier) => tip(e, metric().say((earlier ? was : is)[m]), NAMES[muscles[m]] + (earlier ? ', earlier' : ''));
for (const away of ['scroll', 'pointerdown']) addEventListener(away, () => tip(), { passive: true });
function tip(e, strong, rest) {
  const t = $('tip'); if (!e) { t.style.opacity = 0; return; }
  t.replaceChildren(el('b', strong), document.createTextNode(rest)); t.style.opacity = 1;
  t.style.left = `${Math.min(innerWidth - t.offsetWidth - 8, e.clientX + 14)}px`; t.style.top = `${Math.max(8, e.clientY - t.offsetHeight - 10)}px`;
}

function buildRows() {
  for (let m = 1; m < M; m++) {
    const li = el('li'), button = el('button'), track = el('span', null, 'track'), fill = el('i'), mark = el('b'), n = el('span', '', 'n');
    track.append(fill, mark); button.append(el('span', NAMES[muscles[m]]), track, n); li.append(button);
    button.onclick = () => pick(m, true); button.onpointerenter = () => hover(m); button.onpointerleave = () => hover(0);
    rows[m] = { li, button, fill, mark, n };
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
for (const [m, { name }] of Object.entries(METRICS)) { const b = el('button', name); b.dataset.m = m; b.onclick = () => { state.metric = m; update(); }; $('metrics').append(b); }
$('compare').onchange = (e) => { state.compare = e.target.value; update(); };

/* ---------- the saved picture ---------- */
$('save').onclick = async () => {
  stop();
  const s = slice(), pair = state.compare !== 'off' && was, all = ranked(), top = metric().top(is.map((v) => v ?? 0)), style = getComputedStyle(document.body), look = Object.fromEntries(['page', 'surface', 'text', 'muted', 'bar'].map((k) => [k, style.getPropertyValue(`--${k}`).trim()]));
  const shot = (from, values) => figure.shot(from, tintsFor(values), 714, 885);
  // Two periods are shown from the side the chosen muscle is on.
  const side = BACK.has(muscles[state.picked]) ? Math.PI : 0;
  try {
    const blob = await drawCard({
      title: s.label, sub: `${fmtDate(s.from)} to ${fmtDate(s.to)}${who ? '' : ', example training'}`, stats: totals(), look,
      shots: pair ? [shot(side, was), shot(side, is)] : [shot(0, is), shot(Math.PI, is)], captions: pair ? [s.prevName, s.label] : ['Front', 'Back'],
      legend: { title: metric().name, colours: ramp(), labels: labels() },
      heading: state.metric === 'sets' ? 'Most trained' : 'Longest without training',
      rows: all.slice(0, 5).map(([v, m]) => [NAMES[muscles[m]], Math.min(1, (v ?? 0) / top), metric().short(v) + (pair ? ` (was ${metric().short(was[m])})` : '')]),
      footer: `Made with Body Map from Hevy data${/^(localhost|127\.)/.test(location.hostname) ? '' : ` \u00b7 ${location.host}`}`,
    });
    await handOver(blob, `body-map-${new Date().toISOString().slice(0, 10)}.png`);
  } catch (error) { console.error(error); $('save').textContent = 'Could not save'; setTimeout(() => ($('save').textContent = 'Save a picture'), 3000); }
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
  for (const id of ['controls', 'tools', 'stats', 'detail', 'all']) $(id).hidden = false;
  $('status').hidden = true; if ($('reload')) $('reload').hidden = false;
  $('notes').textContent = `How it counts: a working set gives 1 to the muscle the exercise targets and ½ to each muscle Hevy lists as helping. Warm-ups are left out. ${D.left ? `${D.left} sets, such as cardio and full-body exercises, have no single muscle, so they count in the totals but not on the body. ` : ''}Days since trained counts any set, including helping ones. The colour scales never change, so periods can be compared. The figure is a general shape, not your measurements. ${D.workouts} ${D.workouts === 1 ? 'workout' : 'workouts'}.`;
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
  const model = await fetch('/body.json');
  if (!model.ok) throw new Error(`The 3D model answered ${model.status}`);
  const mesh = await model.json();
  muscles = mesh.muscles; M = muscles.length; buildRows();
  figure = createFigure($('body'), mesh, {
    dark,
    // On a phone the details can be below the screen, so a tap also shows the number next to the finger.
    onPick(m, e, earlier) { if (!D) return; pick(m); if (e.pointerType !== 'mouse') label(m, e, earlier); },
    onHover(m, e, earlier) { if (!D) return; hover(m); if (m) label(m, e, earlier); else tip(); },
  });
  targets = (who && savedTargets()[who]) || {};
  if (!figure) for (const e of [$('save'), $('pair'), ...document.querySelectorAll('.stage .head, .stage .key')]) e.hidden = true;
  if (!figure) $('body').replaceWith(el('p', 'The 3D body needs graphics acceleration, which is off in this browser. Turn it on in the browser\u2019s system settings and restart it, or open this page in another browser. All the numbers are still in the list.', 'card'));
  paint(); dark.onchange = () => (D ? update() : paint());
  const copy = source.kept();
  if (copy?.workouts.length) show(copy);
  try {
    const history = await source.load();
    if (history.workouts.some((w) => w.ex.length)) show(history);
    else { $('sub').textContent = 'Nothing to show yet'; message('There are no logged sets in this Hevy account yet. Log a workout in Hevy and come back.', [['See an example', '/example']]); }
  } catch (error) {
    if (!error.kind) console.error(error);
    if (error.kind === 'signed-out') source.forget();
    const [text, links] = TROUBLE[error.kind] ?? TROUBLE.hevy;
    if (!D) $('sub').textContent = 'Not loaded';
    message(D ? `${text} Until then, this is the last copy.` : text, links);
  }
}
start().catch((error) => {
  console.error(error);
  $('sub').textContent = 'Not loaded';
  message('Body Map could not load completely. Check your connection and try again.', [['Try again', '']]);
});

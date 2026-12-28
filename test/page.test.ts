// The code that runs in the browser: counting and loading. All data here is made up.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { EXERCISES, exampleHistory } from '../src/example.ts';
// @ts-ignore plain JavaScript
import { loader } from '../public/load.js';
// @ts-ignore plain JavaScript
import { dayOf, measure, prepare, restDays, yearEarlier } from '../public/numbers.js';

const body = JSON.parse(readFileSync(new URL('../public/body.json', import.meta.url), 'utf8'));
const muscles: string[] = body.muscles;
const m = (name: string) => muscles.indexOf(name);
const noon = (date: string) => new Date(`${date}T12:00:00`).toISOString();
const library = [
  { id: 'bench', t: 'Bench', p: 'chest', s: ['triceps', 'chest', 'triceps'] },
  { id: 'run', t: 'Run', p: 'cardio', s: [] },
];

test('a set counts once for its target, half for helpers, and never twice', () => {
  const data = prepare([{ id: '1', start: noon('2026-12-01'), ex: [['bench', '', 4], ['run', '', 1], ['gone', 'Old', 2]] }], library, muscles, dayOf(noon('2026-12-14')));
  const all = measure(data, 0, data.last);
  assert.equal(all.weeks, 2);
  assert.deepEqual([all.rate[m('chest')], all.rate[m('triceps')], all.sets, data.left], [2, 1, 7, 3]);
  assert.equal(data.exercises[2].title, 'Old');
});

test('a single workout today is not blown up into a week of them', () => {
  const data = prepare([{ id: '1', start: noon('2026-12-31'), ex: [['bench', '', 4]] }], library, muscles, dayOf(noon('2026-12-31')));
  assert.equal(measure(data, 0, data.last).rate[m('chest')], 4);
  assert.deepEqual(data.months.map((x: any) => x.name), ['Dec 2026']);
});

test('days since trained counts helping sets, ignores later ones, and knows never', () => {
  const data = prepare([{ id: '1', start: noon('2026-12-01'), ex: [['bench', '', 4]] }, { id: '2', start: noon('2026-12-20'), ex: [['bench', '', 1]] }], library, muscles, dayOf(noon('2026-12-28')));
  const today = restDays(data, data.last), earlier = restDays(data, 10);
  assert.deepEqual([today[m('chest')], today[m('triceps')], today[m('calves')]], [8, 8, null]);
  assert.equal(earlier[m('chest')], 10);
});

test('a year earlier is the same weekdays, and only when the history reaches it', () => {
  assert.deepEqual(yearEarlier(400, 427), { from: 36, to: 63 });
  assert.equal(yearEarlier(363, 390), null);
});

test('months cover every day once, across a new year', () => {
  const data = prepare([{ id: '1', start: noon('2026-11-20'), ex: [['bench', '', 4]] }], library, muscles, dayOf(noon('2027-02-03')));
  assert.equal(data.months.length, 4);
  assert.equal(data.months[0].from, 0);
  assert.equal(data.months.at(-1).to, data.last);
  data.months.slice(1).forEach((x: any, i: number) => assert.equal(x.from, data.months[i].to + 1));
});

test('the figure has every muscle Hevy uses, and the example trains most of them', () => {
  const tags = new Set(Buffer.from(body.tag, 'base64'));
  muscles.forEach((name, i) => assert.ok(tags.has(i), name));
  const data = prepare(exampleHistory(new Date('2026-12-28')), EXERCISES, muscles, dayOf(noon('2026-12-28')));
  assert.equal(data.left, 0);
  assert.ok(measure(data, data.last - 90, data.last).rate.filter((r: number) => r > 0).length >= 14);
});

/** A fake server with 25 workouts, one custom exercise and a deleted one. */
function setup() {
  const asked: string[] = [], waits: number[] = [], kept = new Map<string, string>(), fail: number[] = [];
  const w = (i: number, id = 'bench') => ({ id: `w${i}`, start: new Date(Date.UTC(2026, 10, i)).toISOString(), ex: [[id, id, 3]] });
  const all = Array.from({ length: 25 }, (_, i) => w(i + 1, i === 3 ? 'mine' : i === 4 ? 'gone' : 'bench')).reverse();
  let changed = { pages: 0, updated: [] as any[], deleted: [] as string[] };
  const fetcher = async (path: string) => {
    asked.push(path);
    const status = fail.shift();
    if (status) return new Response('', { status });
    const url = new URL(path, 'http://x'), page = Number(url.searchParams.get('page'));
    const send = (value: unknown) => new Response(JSON.stringify(value), { headers: { date: 'Mon, 28 Dec 2026 12:00:00 GMT' } });
    if (url.pathname === '/history') return send({ pages: 3, workouts: all.slice(page * 10 - 10, page * 10) });
    if (url.pathname === '/changes') return send(changed);
    if (url.pathname === '/exercises') return send({ exercises: [...library, { id: 'unused', t: '', p: 'chest', s: [] }] });
    return url.searchParams.get('id') === 'mine' ? send({ id: 'mine', t: 'Mine', p: 'lats', s: [] }) : new Response('', { status: 404 });
  };
  const storage = { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) };
  const open = (who: string | undefined, store: any = storage) => loader({ api: '/', who, storage: store, fetcher, wait: async (ms: number) => void waits.push(ms) });
  return { asked, waits, kept, fail, open, w, change: (c: typeof changed) => void (changed = c) };
}

test('the first visit loads everything, the next only what changed', async () => {
  const s = setup();
  const first = await s.open('ana').load();
  assert.equal(first.workouts.length, 25);
  assert.equal(first.workouts[0].id, 'w1');
  assert.deepEqual(first.library.map((e: any) => [e.id, e.p]).sort(), [['bench', 'chest'], ['gone', ''], ['mine', 'lats']]);

  s.asked.length = 0;
  s.change({ pages: 1, updated: [s.w(26), { ...s.w(2), ex: [] }], deleted: ['w1'] });
  assert.equal(s.open('ana').kept().workouts.length, 25);
  const second = await s.open('ana').load();
  assert.equal(second.workouts.length, 25);
  assert.equal(second.workouts.at(-1).id, 'w26');
  assert.deepEqual(second.workouts[0], { ...s.w(2), ex: [] });
  assert.deepEqual(s.asked, [`/changes?since=${encodeURIComponent('2026-12-28T11:50:00.000Z')}&page=1`, '/exercises']);
});

test('someone else on the same browser never sees the kept copy, and the example keeps nothing', async () => {
  const s = setup();
  await s.open('ana').load();
  assert.equal(s.open('ben').kept(), null);
  s.kept.clear();
  await s.open(undefined).load();
  assert.equal(s.kept.size, 0);
});

test('it waits out the limit, retries a hiccup, and stops when signed out', async () => {
  const s = setup();
  s.fail.push(429, 502);
  assert.equal((await s.open('ana').load()).workouts.length, 25);
  assert.deepEqual(s.waits, [15000, 1000]);
  s.fail.push(401);
  await assert.rejects(s.open('ana').load(), { kind: 'signed-out' });
  s.fail.push(502, 502, 502);
  await assert.rejects(s.open('ana').load(), { kind: 'hevy' });
});

test('it still works when the browser refuses to store anything', async () => {
  const no = () => { throw new Error('denied'); };
  assert.equal((await setup().open('ana', { getItem: no, setItem: no, removeItem: no }).load()).workouts.length, 25);
});

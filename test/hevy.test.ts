// All data here is made up.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createApp } from '../src/app.ts';
import { budget, hevyClient, sharedLibrary } from '../src/hevy.ts';

const answer = (status: number, body: unknown = {}) => (async () => new Response(JSON.stringify(body), { status })) as unknown as typeof fetch;

test('the shared request limit stops early and opens again after the window', () => {
  let at = 0;
  const limit = budget(2, 1000, () => at);
  assert.deepEqual([limit.take(), limit.take(), limit.take()], [true, true, false]);
  at = 1000;
  assert.equal(limit.take(), true);
  limit.exhaust();
  assert.equal(limit.take(), false);
  at = 2000;
  assert.equal(limit.take(), true);
});

test('when Hevy says stop, nobody asks again until the window has passed', async () => {
  let asked = 0;
  const fetcher = (async () => { asked++; return new Response('', { status: 429 }); }) as unknown as typeof fetch;
  const limit = budget();
  const app = createApp(hevyClient({ apiKey: 'k' }, limit, fetcher), sharedLibrary(), { who: 'x' });
  const get = (path: string) => app(new Request(`http://localhost${path}`));
  assert.deepEqual([(await get('/history')).status, (await get('/history')).status], [429, 429]);
  assert.equal(asked, 1);
});

test('an account with nothing in it is empty, not an error', async () => {
  const hevy = hevyClient({ apiKey: 'k' }, budget(), answer(404));
  assert.deepEqual(await hevy.history(1), { pages: 0, workouts: [] });
  assert.deepEqual(await hevy.changes('2026-01-01T00:00:00Z', 1), { pages: 0, updated: [], deleted: [] });
});

test('one person\'s own exercises never enter the list everyone shares', async () => {
  const t = (id: string, is_custom: boolean) => ({ id, title: id, primary_muscle_group: 'chest', secondary_muscle_groups: [], is_custom });
  const hevy = hevyClient({ apiKey: 'k' }, budget(), answer(200, { page_count: 1, exercise_templates: [t('A', false), t('mine', true)] }));
  assert.deepEqual((await sharedLibrary()(hevy)).map((e) => e.id), ['A']);
});

test('odd addresses are refused, and the app only reads', async () => {
  const asked: string[] = [];
  const fetcher = (async (url: string, init: RequestInit) => { asked.push(`${init.method ?? 'GET'} ${url}`); return new Response('{}'); }) as unknown as typeof fetch;
  const app = createApp(hevyClient({ apiKey: 'k' }, budget(), fetcher), sharedLibrary(), { who: 'x' });
  for (const path of ['/history?page=0', '/history?page=1%26x', '/changes?since=soon', '/exercise?id=../workouts', '/exercise']) {
    assert.equal((await app(new Request(`http://localhost${path}`))).status, 400, path);
  }
  assert.equal((await app(new Request('http://localhost/history', { method: 'POST' }))).status, 405);
  assert.deepEqual(asked, []);
});

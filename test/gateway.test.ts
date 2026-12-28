// All data here is made up.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createGateway } from '../src/gateway.ts';

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

/** A fake Hevy that, like the real one, accepts each refresh token once. */
async function setup() {
  const seen: string[] = [];
  const valid = new Set<string>();
  const expired = new Set<string>();
  let issued = 0;
  const issue = (who: string) => {
    const refresh_token = `refresh-${who}-${++issued}`;
    valid.add(refresh_token);
    return { access_token: `access-${who}-${issued}`, refresh_token, user_id: `id-${who}`, username: who };
  };
  const fetcher = (async (url: string, init: RequestInit = {}) => {
    if (url === 'https://hevy.com/api/token') {
      const body = init.body as URLSearchParams;
      if (body.get('grant_type') !== 'refresh_token') return json(issue(body.get('code')!));
      const token = body.get('refresh_token')!;
      return valid.delete(token) ? json(issue(token.split('-')[1])) : json({}, 400);
    }
    const token = (init.headers as Record<string, string>).authorization.replace('Bearer ', '');
    seen.push(token);
    return expired.has(token) ? json({}, 401) : json({ workouts: [{ id: `w-${token.split('-')[1]}`, title: 'Private title', description: 'Private note', start_time: '2026-12-01T10:00:00Z', exercises: [{ exercise_template_id: 'T1', title: 'Bench', notes: 'Private note', sets: [{ type: 'warmup', weight_kg: 20 }, { type: 'normal', weight_kg: 77 }] }] }], page_count: 1 });
  }) as typeof fetch;
  let at = new Date('2027-01-01T00:00:00Z').getTime();
  const start = (clientSecret = 'csecret') => createGateway({
    credentials: { clientId: 'cid', clientSecret, redirectUri: 'http://localhost:4190/callback/hevy' },
    fetcher, now: () => new Date(at),
  });
  let gateway = start();
  const call = (path: string, init: RequestInit = {}, cookie = '') =>
    gateway(new Request(`http://localhost:4190${path}`, { ...init, headers: { cookie } }));

  async function signIn(who: string) {
    const login = await call('/login');
    const state = new URL(login.headers.get('location')!).searchParams.get('state')!;
    const stateCookie = login.headers.getSetCookie()[0].split(';')[0];
    const back = await call(`/callback/hevy?code=${who}&state=${state}`, {}, stateCookie);
    return back.headers.getSetCookie()[0].split(';')[0];
  }
  return {
    seen, call, signIn, valid,
    expire: (token: string) => void expired.add(token),
    restart: (secret?: string) => void (gateway = start(secret)),
    wait: (hours: number) => void (at += hours * 3_600_000),
  };
}

const cookieFrom = (response: Response) => response.headers.getSetCookie().find((c) => c.startsWith('bm_session='))?.split(';')[0];
type Setup = Awaited<ReturnType<typeof setup>>;
const history = (s: Setup, cookie: string) => s.call('/history?page=1', {}, cookie);

test('sign-in needs the matching state, and each person sees only their own workouts', async () => {
  const s = await setup();
  assert.match(await (await s.call('/')).text(), /Connect Hevy/);
  assert.equal((await s.call('/callback/hevy?code=x&state=forged', {}, 'bm_state=other')).status, 400);
  for (const path of ['/history', '/changes?since=2026-01-01T00:00:00Z', '/exercises', '/exercise?id=T1']) assert.equal((await s.call(path)).status, 401);
  assert.equal(s.seen.length, 0, 'nothing was asked of Hevy');

  const ana = await s.signIn('ana'), ben = await s.signIn('ben');
  const [a, b] = [await history(s, ana), await history(s, ben)];
  assert.equal((await a.json()).workouts[0].id, 'w-ana');
  assert.equal((await b.json()).workouts[0].id, 'w-ben');
  assert.deepEqual(s.seen, ['access-ana-1', 'access-ben-2']);
  const pages = [await (await s.call('/', {}, ana)).text(), await (await s.call('/', {}, ben)).text()];
  assert.match(pages[0], /Signed in as ana/);
  const who = pages.map((p) => p.match(/data-who="([^"]+)"/)![1]);
  assert.notEqual(who[0], who[1]);
  assert.doesNotMatch(pages[0], /id-ana|access-|refresh-/);

  assert.doesNotMatch(Buffer.from(ana.split('=')[1], 'base64url').toString('latin1') + ana, /access|refresh|id-ana/, 'the cookie is unreadable');
  const plain = `bm_session=${Buffer.from(JSON.stringify({ account: { user_id: 'id-ana' }, expires: 9e15 })).toString('base64url')}`;
  for (const forged of [plain, ana.slice(0, -3) + 'AAA', 'bm_session=x', 'bm_session=']) assert.equal((await history(s, forged)).status, 401);
});

test('weights, notes and workout names never reach the browser', async () => {
  const s = await setup();
  const body = await (await history(s, await s.signIn('ana'))).text();
  assert.deepEqual(JSON.parse(body), { pages: 1, workouts: [{ id: 'w-ana', start: '2026-12-01T10:00:00Z', ex: [['T1', 'Bench', 1]] }] });
});

test('sign-ins survive a restart, renewed tokens reach the browser, and a spent one ends cleanly', async () => {
  const s = await setup();
  const old = await s.signIn('ana');
  s.restart();
  const first = await history(s, old);
  assert.equal(first.status, 200);
  assert.equal(cookieFrom(first), undefined, 'no new cookie when nothing changed');

  s.expire('access-ana-1');
  // The page asks for several things at once: they must share one renewal.
  const together = await Promise.all([1, 2, 3, 4, 5].map(() => history(s, old)));
  assert.deepEqual(together.map((r) => r.status), [200, 200, 200, 200, 200]);
  const next = cookieFrom(together[0])!;
  assert.ok(next);
  s.restart();
  const refused = await history(s, old);
  assert.equal(refused.status, 401);
  assert.equal(cookieFrom(refused), 'bm_session=');
  assert.equal(refused.headers.get('clear-site-data'), null, 'targets survive until Disconnect');
  assert.equal((await history(s, next)).status, 200);
});

test('sessions end after 30 days or when the client secret is rotated', async () => {
  const s = await setup();
  const ana = await s.signIn('ana');
  s.wait(24 * 29);
  assert.equal((await history(s, ana)).status, 200, 'dropped from memory, restored from the cookie');
  s.wait(24 * 2);
  assert.equal((await history(s, ana)).status, 401);
  const ben = await s.signIn('ben');
  s.restart('rotated');
  assert.equal((await history(s, ben)).status, 401);
});

test('disconnecting needs the page token and clears the sign-in and the kept history', async () => {
  const s = await setup();
  const ana = await s.signIn('ana');
  const csrf = (await (await s.call('/', {}, ana)).text()).match(/name="csrf" value="([^"]*)"/)![1];
  s.restart(); // the page was opened before the server went to sleep
  const post = (token: string) => s.call('/disconnect', { method: 'POST', body: new URLSearchParams({ csrf: token }) }, ana);
  assert.equal((await post('wrong')).status, 403);
  const done = await post(csrf);
  assert.equal(done.status, 200);
  assert.match(done.headers.getSetCookie()[0], /^bm_session=;.*Max-Age=0/);
  assert.equal(done.headers.get('clear-site-data'), '"storage"');
});

test('a second tab keeps the first one valid, and an old approval page is harmless once signed in', async () => {
  const s = await setup();
  const first = await s.call('/login');
  const second = await s.call('/login', {}, first.headers.getSetCookie()[0].split(';')[0]);
  assert.equal(second.headers.get('location'), first.headers.get('location'));
  const stale = await s.call('/callback/hevy?code=ana&state=old', {}, await s.signIn('ana'));
  assert.equal(stale.headers.get('location'), '/');
});

test('the example and the page files need no sign-in, and pages allow only their own scripts', async () => {
  const s = await setup();
  const shown = await s.call('/example');
  assert.match(shown.headers.get('content-security-policy')!, /default-src 'none'; script-src 'self'/);
  assert.doesNotMatch(await shown.text(), /<script(?![^>]*src=)|style="|onclick=/);
  assert.ok((await (await s.call('/example/history')).json()).workouts.length > 100);
  const script = await s.call('/map.js');
  assert.match(script.headers.get('content-type')!, /javascript/);
  for (const path of ['/../.env', '/.env', '/src/server.ts', '/package.json']) assert.notEqual((await s.call(path)).status, 200);
  assert.equal(s.seen.length, 0);
});

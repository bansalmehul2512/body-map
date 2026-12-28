// The pages and data for one person. Everything here only reads.
import { EXERCISES, exampleHistory } from './example.ts';
import { file } from './files.ts';
import { HevyError, type Exercise, type Hevy } from './hevy.ts';
import { landing, page, privacy, respond, type Viewer } from './views.ts';

export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });

const PAGE = /^[1-9]\d{0,3}$/;
const DATE = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d+)?Z$/;
export const DATA_PATHS = new Set(['/history', '/changes', '/exercises', '/exercise']);

/** The same addresses as a real account, answered with made-up training. */
export function example(url: URL): Response | null {
  if (url.pathname === '/example') return page({ api: '/example/' });
  if (url.pathname === '/example/history') return json({ pages: 1, workouts: exampleHistory() });
  if (url.pathname === '/example/exercises') return json({ exercises: EXERCISES });
  return null;
}

/** A public site before Hevy sign-in is set up. It has no way to reach anyone's data. */
export function exampleOnly(about: { contact?: string; hosting?: string }) {
  return async (request: Request): Promise<Response> => {
    const url = new URL(request.url);
    if (request.method !== 'GET') return json({ error: 'not-allowed' }, 405);
    if (url.pathname === '/') return respond(landing(false));
    if (url.pathname === '/privacy') return respond(privacy({ ...about, days: 30 }));
    return file(request, url.pathname) ?? example(url) ?? new Response(null, { status: 302, headers: { location: '/' } });
  };
}

export function createApp(hevy: Hevy, library: (hevy: Hevy) => Promise<Exercise[]>, viewer: Viewer) {
  async function data(url: URL): Promise<Response> {
    const n = url.searchParams.get('page') ?? '1';
    if (!PAGE.test(n)) return json({ error: 'bad-request' }, 400);
    if (url.pathname === '/history') return json(await hevy.history(Number(n)));
    if (url.pathname === '/changes') {
      const since = url.searchParams.get('since') ?? '';
      return DATE.test(since) ? json(await hevy.changes(since, Number(n))) : json({ error: 'bad-request' }, 400);
    }
    if (url.pathname === '/exercises') return json({ exercises: await library(hevy) });
    const id = url.searchParams.get('id') ?? '';
    return /^[\w-]{1,64}$/.test(id) ? json(await hevy.exercise(id)) : json({ error: 'bad-request' }, 400);
  }

  return async (request: Request): Promise<Response> => {
    const url = new URL(request.url);
    if (request.method !== 'GET') return json({ error: 'not-allowed' }, 405);
    if (url.pathname === '/') return page({ api: '/', viewer });
    if (!DATA_PATHS.has(url.pathname)) return new Response(null, { status: 302, headers: { location: '/' } });
    try {
      return await data(url);
    } catch (error) {
      const status = error instanceof HevyError ? error.status : 0;
      if (status !== 429) console.error(error instanceof Error ? error.message : error);
      return status === 429 ? json({ error: 'busy' }, 429) : status === 404 ? json({ error: 'missing' }, 404) : json({ error: 'hevy' }, 502);
    }
  };
}

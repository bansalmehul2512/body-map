// Sits in front of the app when Hevy sign-in is configured: works out who is
// asking and hands the request to an app bound to that person's account only.
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { accountStore, authorizeUrl, type Account, type HevyCredentials } from './accounts.ts';
import { createApp, DATA_PATHS, example, json } from './app.ts';
import { file } from './files.ts';
import { budget, hevyClient, sharedLibrary } from './hevy.ts';
import { sealer } from './seal.ts';
import { landing, notice, privacy, respond } from './views.ts';

export interface GatewayOptions {
  credentials: HevyCredentials;
  contact?: string;
  /** Who runs the server and where, for the privacy page. */
  hosting?: string;
  now?: () => Date;
  fetcher?: typeof fetch;
}

/** What the browser keeps, encrypted. */
interface Session {
  account: Account;
  expires: number;
}

const DAY = 86_400_000;
const SESSION_DAYS = 30;
const IDLE = 3_600_000; // after this long without a visit, a person is dropped from memory

export function createGateway(options: GatewayOptions) {
  const { credentials, now = () => new Date(), fetcher = fetch } = options;
  const store = accountStore(credentials, fetcher, now);
  const redirectUri = new URL(credentials.redirectUri);
  const sessions = sealer(credentials.clientSecret, 'body-map-session');
  const csrfKey = createHmac('sha256', credentials.clientSecret).update('body-map-csrf').digest();
  // One limit and one exercise list for everybody, because Hevy counts requests per server.
  const limit = budget(undefined, undefined, () => now().getTime());
  const library = sharedLibrary(() => now().getTime());
  const apps = new Map<string, { handle: (r: Request) => Promise<Response>; csrf: string; used: number }>();

  const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));
  const cookie = (name: string, value: string, maxAge: number) =>
    `${name}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${redirectUri.protocol === 'https:' ? '; Secure' : ''}`;
  const readCookie = (request: Request, name: string) =>
    request.headers.get('cookie')?.match(new RegExp(`(?:^|; )${name}=([^;]*)`))?.[1] ?? '';
  const sessionCookie = (session: Session) =>
    cookie('bm_session', sessions.seal(session), Math.max(0, Math.floor((session.expires - now().getTime()) / 1000)));

  function readSession(request: Request): Session | null {
    const session = sessions.open<Session>(readCookie(request, 'bm_session'));
    return session && session.expires > now().getTime() ? session : null;
  }

  function dropIdle() {
    for (const [userId, app] of apps) {
      if (now().getTime() - app.used < IDLE) continue;
      apps.delete(userId);
      store.remove(userId);
    }
  }

  /** Ends the sign-in. The page then deletes the history it kept, but not the person's targets. */
  function signOut(response: Response) {
    response.headers.append('set-cookie', cookie('bm_session', '', 0));
    return response;
  }

  function redirect(location: string, ...cookies: string[]) {
    const headers = new Headers({ location, 'cache-control': 'no-store' });
    for (const c of cookies) headers.append('set-cookie', c);
    return new Response(null, { status: 302, headers });
  }

  async function callback(request: Request, url: URL) {
    if (url.searchParams.get('error')) return respond(notice('Not connected', 'You declined access, so nothing was saved.'));
    const state = url.searchParams.get('state') ?? '';
    const code = url.searchParams.get('code');
    const expected = readCookie(request, 'bm_state');
    if (!code || !state || !same(state, expected)) {
      // Going back to an old approval page after signing in is harmless.
      if (readSession(request)) return redirect('/');
      console.error(`Sign-in rejected: ${expected ? 'state did not match' : 'no state cookie'}`);
      return respond(notice('Sign-in expired', 'That approval page was out of date. Nothing was saved.', '<p><a href="/login">Connect Hevy again</a></p>'), 400);
    }
    const account = await store.signIn(code);
    apps.delete(account.user_id);
    return redirect('/', sessionCookie({ account, expires: now().getTime() + SESSION_DAYS * DAY }), cookie('bm_state', '', 0));
  }

  async function route(request: Request): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === '/privacy') return respond(privacy({ contact: options.contact, hosting: options.hosting, days: SESSION_DAYS }));
    const open = request.method === 'GET' ? file(request, url.pathname) ?? example(url) : null;
    if (open) return open;
    if (url.pathname === '/login') {
      // The state cookie has to be set on the same host Hevy will send the person back to.
      if (url.host !== redirectUri.host) return redirect(`${redirectUri.origin}/login`);
      // A second tab reuses the pending value, so approving from either one works.
      const pending = readCookie(request, 'bm_state');
      const state = /^[a-f0-9]{48}$/.test(pending) ? pending : randomBytes(24).toString('hex');
      return redirect(authorizeUrl(credentials, state), cookie('bm_state', state, 3600));
    }
    if (url.pathname === redirectUri.pathname) return callback(request, url);

    dropIdle();
    const session = readSession(request);
    if (!session) {
      if (DATA_PATHS.has(url.pathname)) return json({ error: 'signed-out' }, 401);
      return request.method === 'GET' && url.pathname === '/' ? signOut(respond(landing())) : redirect('/');
    }
    store.restore(session.account);
    const { user_id: userId, username } = session.account;

    let app = apps.get(userId);
    if (!app) {
      // The same after a restart, so pages that are already open keep working.
      const csrf = createHmac('sha256', csrfKey).update(userId).digest('hex');
      const who = createHmac('sha256', csrfKey).update(`who ${userId}`).digest('hex').slice(0, 24);
      app = {
        csrf,
        used: 0,
        handle: createApp(hevyClient({ token: store.tokenFor(userId) }, limit, fetcher), library, { who, username, csrf }),
      };
      apps.set(userId, app);
    }
    app.used = now().getTime();

    if (url.pathname === '/disconnect' && request.method === 'POST') {
      if ((await request.formData()).get('csrf') !== app.csrf) {
        return respond(notice('Page expired', 'Reload the home page and try again.'), 403);
      }
      store.remove(userId);
      apps.delete(userId);
      const page = signOut(respond(notice('Disconnected', 'Body Map deleted your sign-in, history and targets from this browser, and your sign-in from its memory. Nothing in Hevy changed. If you also connected on another device, disconnect there too, or remove Body Map in your Hevy settings to end access everywhere.')));
      page.headers.set('clear-site-data', '"storage"');
      return page;
    }

    const response = await app.handle(request);
    const current = store.get(userId);
    if (!current) return signOut(json({ error: 'signed-out' }, 401));
    // Hevy issued new tokens during this request: the browser's copy has to follow.
    if (current.renewed !== session.account.renewed) response.headers.append('set-cookie', sessionCookie({ ...session, account: current }));
    return response;
  }

  async function handle(request: Request): Promise<Response> {
    try {
      return await route(request);
    } catch (error) {
      console.error(error instanceof Error ? error.message : error);
      return respond(notice('Sign-in failed', 'Hevy could not be reached or refused the request. Try again from the home page.'), 502);
    }
  }

  return handle;
}

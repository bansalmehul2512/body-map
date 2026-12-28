// Reads from Hevy. There is deliberately no way to write anything back.
const BASE = 'https://api.hevyapp.com/v1';

/** An API key (local use) or a signed-in person's access token, renewed when Hevy rejects it. */
export type Auth = { apiKey: string } | { token: (rejected?: string) => Promise<string> };

export class HevyError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

/**
 * Hevy allows 1,000 requests per 5 minutes for the whole server, shared by everyone using it.
 * This stops a little earlier and starts again when the window has passed.
 */
export function budget(limit = 900, windowMs = 300_000, now: () => number = Date.now) {
  let used = 0;
  let ends = 0;
  const roll = () => { if (now() >= ends) { used = 0; ends = now() + windowMs; } };
  return {
    take() { roll(); return used < limit && ++used > 0; },
    /** Hevy said stop, so nothing more goes out until a full window has passed. */
    exhaust() { used = limit; ends = now() + windowMs; },
  };
}
export type Budget = ReturnType<typeof budget>;

/** One workout, reduced to what the map needs. Weights, notes and titles never leave the server. */
export interface Workout { id: string; start: string; ex: [templateId: string, title: string, sets: number][] }
export interface Exercise { id: string; t: string; p: string; s: string[] }

export function slim(w: any): Workout {
  return {
    id: w.id,
    start: w.start_time,
    ex: (w.exercises ?? [])
      .map((e: any) => [e.exercise_template_id, e.title, e.sets.filter((s: any) => s.type !== 'warmup').length])
      .filter((e: any) => e[2] > 0),
  };
}
const slimExercise = (t: any): Exercise => ({ id: t.id, t: t.title, p: t.primary_muscle_group, s: t.secondary_muscle_groups ?? [] });

export interface Hevy {
  history(page: number): Promise<{ pages: number; workouts: Workout[] }>;
  changes(since: string, page: number): Promise<{ pages: number; updated: Workout[]; deleted: string[] }>;
  exercise(id: string): Promise<Exercise>;
  /** Hevy's own exercises, the same for everybody. Custom ones are left out. */
  library(): Promise<Exercise[]>;
}

export function hevyClient(auth: Auth, limit: Budget, fetcher: typeof fetch = fetch): Hevy {
  async function call(path: string): Promise<any> {
    const send = async (token: string | null) => {
      if (!limit.take()) throw new HevyError(429, 'Waiting for the Hevy request limit');
      return fetcher(BASE + path, {
        headers: 'apiKey' in auth ? { 'api-key': auth.apiKey } : { authorization: `Bearer ${token}` },
        signal: AbortSignal.timeout(15_000),
      });
    };
    const token = 'token' in auth ? await auth.token() : null;
    let response = await send(token);
    if (response.status === 401 && 'token' in auth) response = await send(await auth.token(token!));
    if (response.status === 429) limit.exhaust();
    if (!response.ok) throw new HevyError(response.status, `Hevy answered ${response.status} for ${path.split(/[?]/)[0]}`);
    return response.json();
  }

  // Hevy answers 404 for a list with nothing in it.
  const list = (path: string) => call(path).catch((error) => { if (error instanceof HevyError && error.status === 404) return {}; throw error; });

  return {
    async history(page) {
      const data = await list(`/workouts?page=${page}&pageSize=10`);
      return { pages: data.page_count ?? 0, workouts: (data.workouts ?? []).map(slim) };
    },
    async changes(since, page) {
      const data = await list(`/workouts/events?page=${page}&pageSize=10&since=${encodeURIComponent(since)}`);
      const events: any[] = data.events ?? [];
      return {
        pages: data.page_count ?? 0,
        updated: events.filter((e) => e.type === 'updated').map((e) => slim(e.workout)),
        deleted: events.filter((e) => e.type === 'deleted').map((e) => e.id),
      };
    },
    exercise: async (id) => slimExercise(await call(`/exercise_templates/${encodeURIComponent(id)}`)),
    async library() {
      const all: any[] = [];
      for (let page = 1; page <= 30; page++) {
        const data = await call(`/exercise_templates?page=${page}&pageSize=100`);
        all.push(...data.exercise_templates);
        if (page >= data.page_count) break;
      }
      return all.filter((t) => !t.is_custom).map(slimExercise);
    },
  };
}

/** Hevy's exercise list, fetched once a day with whoever happens to ask first. */
export function sharedLibrary(now: () => number = Date.now) {
  let held: Promise<Exercise[]> | null = null;
  let until = 0;
  return (hevy: Hevy) => {
    if (!held || now() > until) {
      until = now() + 86_400_000;
      held = hevy.library().catch((error) => { held = null; throw error; });
    }
    return held;
  };
}

// Fetches the history, and keeps a copy in this browser so later visits only ask for what changed.
const KEY = 'body-map', VERSION = 1, AT_ONCE = 5, OVERLAP = 10 * 60e3;

export class LoadError extends Error { constructor(kind) { super(kind); this.kind = kind; } }

const pause = (ms) => new Promise((done) => setTimeout(done, ms));

export function loader({ api, who, storage, fetcher = (...a) => fetch(...a), wait = pause, say = () => {} }) {
  let clock = 0; // the server's time, so a wrong clock on this device does not skip workouts

  async function get(path) {
    for (let tries = 0, busy = 0; ;) {
      let response;
      try { response = await fetcher(api + path); } catch { response = null; }
      if (response?.ok) { clock ||= Date.parse(response.headers.get('date')) || Date.now(); return response.json(); }
      if (response?.status === 401) throw new LoadError('signed-out');
      if (response?.status === 404) throw new LoadError('missing');
      if (response?.status === 429) {
        if (++busy > 24) throw new LoadError('busy');
        say({ busy: true });
        await wait(15e3);
      } else {
        if (++tries > 2) throw new LoadError('hevy');
        await wait(1000 * tries);
      }
    }
  }

  async function each(items, work) {
    const queue = [...items];
    await Promise.all(Array.from({ length: Math.min(AT_ONCE, queue.length) }, async () => { while (queue.length) await work(queue.shift()); }));
  }

  function kept() {
    if (!who) return null;
    try {
      const copy = JSON.parse(storage.getItem(KEY));
      return copy?.version === VERSION && copy.who === who ? copy : null;
    } catch { return null; }
  }
  function keep(copy) {
    if (!who) return;
    try { storage.setItem(KEY, JSON.stringify({ version: VERSION, who, ...copy })); }
    catch { try { storage.removeItem(KEY); } catch { /* storage is switched off */ } } // full: load it all next time
  }

  async function everything() {
    const found = new Map(), take = (list) => list.forEach((w) => found.set(w.id, w));
    const first = await get('history?page=1');
    take(first.workouts);
    let done = 1;
    const tell = () => say({ done, total: Math.max(1, first.pages), workouts: found.size });
    tell();
    await each(Array.from({ length: Math.max(0, first.pages - 1) }, (_, i) => i + 2), async (page) => { take((await get(`history?page=${page}`)).workouts); done++; tell(); });
    return found;
  }

  async function changes(copy) {
    const found = new Map(copy.workouts.map((w) => [w.id, w])), since = encodeURIComponent(new Date(copy.synced - OVERLAP).toISOString());
    const pages = [await get(`changes?since=${since}&page=1`)];
    if (pages[0].pages > 50) return everything();
    await each(Array.from({ length: Math.max(0, pages[0].pages - 1) }, (_, i) => i + 2), async (page) => { pages[page - 1] = await get(`changes?since=${since}&page=${page}`); });
    // Newest first, so go backwards and let the newest have the last word.
    for (const page of pages.reverse()) { for (const w of page.updated) found.set(w.id, w); for (const id of page.deleted) found.delete(id); }
    return found;
  }

  return {
    /** What this browser already has, to show at once. */
    kept,
    forget() { try { storage.removeItem(KEY); } catch { /* nothing kept */ } },
    async load() {
      const copy = kept(), found = copy ? await changes(copy) : await everything();
      const workouts = [...found.values()].sort((a, b) => a.start.localeCompare(b.start));
      const { exercises } = await get('exercises');
      const have = new Set(exercises.map((e) => e.id)), own = new Map((copy?.own ?? []).map((e) => [e.id, e]));
      const missing = [...new Set(workouts.flatMap((w) => w.ex.map((e) => e[0])))].filter((id) => !have.has(id) && !own.has(id));
      // Exercises the person made. Deleted ones stay in the totals without a muscle.
      await each(missing, async (id) => {
        try { own.set(id, await get(`exercise?id=${encodeURIComponent(id)}`)); }
        catch (error) { if (error.kind !== 'missing') throw error; own.set(id, { id, p: '', s: [] }); }
      });
      const used = new Set(workouts.flatMap((w) => w.ex.map((e) => e[0])));
      const library = [...exercises.filter((e) => used.has(e.id)), ...own.values()];
      keep({ synced: clock, workouts, own: [...own.values()], library });
      return { workouts, library };
    },
  };
}

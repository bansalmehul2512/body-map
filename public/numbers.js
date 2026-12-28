// Turns workouts into weekly sets per muscle. No page or network code, so it can be tested alone.
export const DAY = 864e5;

/** The calendar day where the person is, as a whole number. */
export const dayOf = (time) => { const d = new Date(time); return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY; };

const monthName = (t) => new Date(t).toLocaleDateString('en-GB', { month: 'short', year: 'numeric', timeZone: 'UTC' });

/** Days are counted from the first workout. `muscles[0]` is the plain body. */
export function prepare(workouts, library, muscles, today = dayOf(Date.now())) {
  const known = new Map(library.map((e) => [e.id, e]));
  const muscle = (name) => Math.max(0, muscles.indexOf(name));
  const days = workouts.map((w) => dayOf(w.start));
  const first = days.reduce((a, b) => Math.min(a, b), Infinity), end = days.reduce((a, b) => Math.max(a, b), today);
  const exercises = [], ids = new Map(), log = [];
  let left = 0;
  workouts.forEach((w, session) => {
    for (const [id, title, sets] of w.ex) {
      if (!ids.has(id)) {
        const e = known.get(id), p = muscle(e?.p);
        ids.set(id, exercises.length);
        exercises.push({ title: e?.t ?? title, p, s: [...new Set((e?.s ?? []).map(muscle))].filter((m) => m && m !== p) });
      }
      const x = ids.get(id);
      if (!exercises[x].p && !exercises[x].s.length) left += sets;
      log.push([days[session] - first, session, x, sets]);
    }
  });
  const last = end - first, months = [], start = new Date(first * DAY);
  for (let y = start.getUTCFullYear(), m = start.getUTCMonth(); ; m++) {
    const from = Date.UTC(y, m, 1) / DAY - first, to = Date.UTC(y, m + 1, 1) / DAY - first - 1;
    if (from > last) break;
    months.push({ from: Math.max(0, from), to: Math.min(last, to), name: monthName(Date.UTC(y, m, 1)) });
  }
  return { first, last, workouts: workouts.length, exercises, log, left, months, size: muscles.length };
}

/** Weekly sets per muscle between two days, both included. */
export function measure(data, from, to) {
  // Less than a week counts as a week, so one workout is not shown as seven.
  const weeks = Math.max(1, (to - from + 1) / 7), M = data.size;
  const main = new Float64Array(M), help = new Float64Array(M), last = new Int32Array(M).fill(-1), ex = Array.from({ length: M }, () => new Map()), sessions = new Set();
  let sets = 0;
  for (const [day, session, x, n] of data.log) {
    if (day < from || day > to) continue;
    sets += n; sessions.add(session);
    const add = (m, credit, into) => { into[m] += credit; last[m] = Math.max(last[m], day); ex[m].set(x, (ex[m].get(x) ?? 0) + credit); };
    const { p, s } = data.exercises[x];
    if (p) add(p, n, main);
    for (const m of s) add(m, n / 2, help);
  }
  return { weeks, sets, sessions: sessions.size, main, help, last, ex, rate: Array.from(main, (v, m) => (v + help[m]) / weeks) };
}

/** Days between the last set for each muscle (helping sets included) and the end of `to`. Null if there was none. */
export function restDays(data, to) {
  const last = new Array(data.size).fill(-1);
  for (const [day, , x] of data.log) {
    if (day > to) continue;
    const { p, s } = data.exercises[x];
    for (const m of p ? [p, ...s] : s) last[m] = Math.max(last[m], day);
  }
  return last.map((day) => (day < 0 ? null : to - day));
}

/** The same length of time 52 weeks earlier, so the same weekdays, or null if the history does not go back that far. */
export const yearEarlier = (from, to) => (from >= 364 ? { from: from - 364, to: to - 364 } : null);

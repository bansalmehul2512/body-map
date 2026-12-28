// A made-up lifter for people who have not connected yet. Nobody's real training.
import type { Exercise, Workout } from './hevy.ts';

export const EXERCISES: Exercise[] = ([
  ['Bench Press', 'chest', 'triceps', 'shoulders'], ['Incline Press', 'chest', 'shoulders', 'triceps'], ['Overhead Press', 'shoulders', 'triceps'], ['Lateral Raise', 'shoulders'], ['Triceps Pushdown', 'triceps'],
  ['Pull Up', 'lats', 'biceps', 'upper_back'], ['Seated Row', 'upper_back', 'lats', 'biceps'], ['Biceps Curl', 'biceps', 'forearms'], ['Shrug', 'traps', 'forearms'],
  ['Squat', 'quadriceps', 'glutes', 'hamstrings', 'lower_back'], ['Romanian Deadlift', 'hamstrings', 'glutes', 'lower_back'], ['Leg Extension', 'quadriceps'], ['Calf Raise', 'calves'],
  ['Cable Crunch', 'abdominals'], ['Hip Abduction', 'abductors', 'glutes'], ['Hip Adduction', 'adductors'],
] as string[][]).map(([t, p, ...s], i) => ({ id: `example-${i}`, t, p, s }));

const DAYS = [[0, 1, 2, 3, 4], [5, 6, 7, 8, 13], [9, 10, 11, 12, 13, 14, 15]]; // push, pull, legs
const LENGTH = 540;

export function exampleHistory(today = new Date()): Workout[] {
  let seed = 7;
  const chance = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const workouts: Workout[] = [];
  let turn = 0;
  for (let ago = LENGTH; ago >= 1; ago -= chance() < 0.6 ? 2 : 1) {
    const kind = turn++ % 3;
    // Starts out skipping most leg days, then makes up for it.
    if (kind === 2 && ago > 260 && chance() < 0.8) continue;
    if (chance() < 0.12) continue;
    const start = new Date(today.getTime() - ago * 86_400_000);
    start.setUTCHours(17, 0, 0, 0);
    workouts.push({
      id: `example-workout-${ago}`,
      start: start.toISOString(),
      ex: DAYS[kind].filter(() => chance() < 0.88).map((i) => [EXERCISES[i].id, EXERCISES[i].t, (ago < 200 ? 3 : 2) + (chance() < 0.4 ? 1 : 0)]),
    });
  }
  return workouts.reverse();
}

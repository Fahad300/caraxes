// Everything the Progress and Profile tabs show, worked out from what you
// logged. Pure functions with no storage or React in them, so the rules can be
// tested on their own (scripts/stats.test.mjs).

export interface HistorySet {
  exerciseKey: string;
  exerciseName: string;
  muscle: string | null; // display group, e.g. "Chest"
  sessionId: string;
  dateKey: string; // the day its workout began, YYYY-MM-DD
  loggedAt: string;
  weight: number;
  reps: number;
  setNumber: number;
}

export interface HistorySession {
  id: string;
  dateKey: string;
  routineDayId: string | null;
  name: string;
  ended: boolean;
  sets: number; // logged, warm-ups left out
  plannedSets: number | null; // null when it was started without a plan
  fixedXp: number | null; // earned under the old rule, per set
}

export interface History {
  sets: HistorySet[]; // oldest first, without warm-ups
  sessions: HistorySession[];
  proteinByDay: Record<string, number>;
  waterByDay: Record<string, number>;
  weights: { dateKey: string; kg: number }[]; // oldest first
  sleepDays: string[];
  sleepMinutesByDay: Record<string, number>;
  supplementDays: string[]; // days with at least one supplement ticked
  targetsByDay: Record<string, Targets>; // what past days were measured against
}

export interface Targets {
  proteinG: number | null;
  waterMl: number | null;
  weightKg?: number | null; // the body weight you are working towards
}

// ------------------------------------------------------------------- dates
function addDays(dateKey: string, days: number): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d + days));
  return date.toISOString().slice(0, 10);
}

export const daysAgo = (today: string, days: number) => addDays(today, -days);

// The Monday that starts the week a day falls in.
export function mondayKey(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const weekday = (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7;
  return addDays(dateKey, -weekday);
}

// ---------------------------------------------------------------- strength
// Epley estimate. One rep is the lift itself; no load means no estimate.
export function estimatedOneRepMax(weight: number, reps: number): number {
  if (weight <= 0 || reps <= 0) return 0;
  return reps === 1 ? weight : weight * (1 + reps / 30);
}

// Loaded sets rank by estimated max; bodyweight sets rank by reps.
function isBetter(a: HistorySet, b: HistorySet): boolean {
  const ea = estimatedOneRepMax(a.weight, a.reps);
  const eb = estimatedOneRepMax(b.weight, b.reps);
  return ea === eb ? a.reps > b.reps : ea > eb;
}

export interface PersonalRecord {
  exerciseKey: string;
  exerciseName: string;
  weight: number;
  reps: number;
  dateKey: string;
  // Beat an earlier session's best. A first-ever session sets a mark, but
  // there was nothing to beat.
  improved: boolean;
}

// The best set per exercise, most recent record first.
export function personalRecords(sets: HistorySet[]): PersonalRecord[] {
  const best = new Map<string, { set: HistorySet; improved: boolean }>();
  for (const s of sets) {
    if (s.reps <= 0) continue;
    const current = best.get(s.exerciseKey);
    if (!current) {
      best.set(s.exerciseKey, { set: s, improved: false });
    } else if (isBetter(s, current.set)) {
      best.set(s.exerciseKey, {
        set: s,
        improved: current.improved || current.set.sessionId !== s.sessionId,
      });
    }
  }
  return [...best.values()]
    .map(({ set, improved }) => ({
      exerciseKey: set.exerciseKey,
      exerciseName: set.exerciseName,
      weight: set.weight,
      reps: set.reps,
      dateKey: set.dateKey,
      improved,
    }))
    .sort((a, b) => (a.dateKey < b.dateKey ? 1 : a.dateKey > b.dateKey ? -1 : 0));
}

export interface Point {
  dateKey: string;
  value: number;
}

// Best estimated max on each day the exercise was trained.
export function strengthTrend(sets: HistorySet[], exerciseKey: string, since: string): Point[] {
  const byDay = new Map<string, number>();
  for (const s of sets) {
    if (s.exerciseKey !== exerciseKey || s.dateKey < since) continue;
    const e = estimatedOneRepMax(s.weight, s.reps);
    if (e > 0) byDay.set(s.dateKey, Math.max(byDay.get(s.dateKey) ?? 0, e));
  }
  return [...byDay].map(([dateKey, value]) => ({ dateKey, value })).sort((a, b) => (a.dateKey < b.dateKey ? -1 : 1));
}

export const volumeOf = (sets: { weight: number; reps: number }[]) =>
  sets.reduce((sum, s) => sum + s.weight * s.reps, 0);

// Kilograms lifted in each of the last `weeks` Monday-to-Sunday weeks, oldest
// first, empty weeks included.
export function weeklyVolume(sets: HistorySet[], today: string, weeks: number): Point[] {
  const thisMonday = mondayKey(today);
  const totals = new Map<string, number>();
  for (let i = weeks - 1; i >= 0; i--) totals.set(addDays(thisMonday, -7 * i), 0);
  for (const s of sets) {
    const key = mondayKey(s.dateKey);
    const total = totals.get(key);
    if (total !== undefined) totals.set(key, total + s.weight * s.reps);
  }
  return [...totals].map(([dateKey, value]) => ({ dateKey, value }));
}

// Sets per muscle group over the last seven days, today included.
export function muscleLoad(sets: HistorySet[], today: string): Record<string, number> {
  const since = daysAgo(today, 6);
  const counts: Record<string, number> = {};
  for (const s of sets) {
    if (!s.muscle || s.dateKey < since || s.dateKey > today) continue;
    counts[s.muscle] = (counts[s.muscle] ?? 0) + 1;
  }
  return counts;
}

// ------------------------------------------------------------- consistency
// The targets that counted on a day: the ones kept with it, or today's. A new
// target never changes what an old day was worth.
const reached = (h: History, targets: Targets, byDay: Record<string, number>, key: 'proteinG' | 'waterMl') =>
  Object.keys(byDay).filter((day) => {
    const target = (h.targetsByDay[day] ?? targets)[key];
    return !!target && byDay[day] >= target;
  });
export const proteinDays = (h: History, targets: Targets) => reached(h, targets, h.proteinByDay, 'proteinG');
export const waterDays = (h: History, targets: Targets) => reached(h, targets, h.waterByDay, 'waterMl');

// A day counts towards the streak when you trained or met a target.
export const streakDays = (h: History, targets: Targets): Set<string> =>
  new Set([...h.sets.map((s) => s.dateKey), ...proteinDays(h, targets), ...waterDays(h, targets)]);

// Days with anything logged at all: how streaks were counted at first.
export const loggedDays = (h: History): Set<string> =>
  new Set([
    ...h.sets.map((s) => s.dateKey),
    ...Object.keys(h.proteinByDay),
    ...Object.keys(h.waterByDay),
    ...h.weights.map((w) => w.dateKey),
    ...h.sleepDays,
  ]);

const FREE_EVERY = 7;

// Counts back from a day. One missed day in any seven is forgiven, so a day
// off doesn't end weeks of work; it just isn't counted.
function streakBack(days: Set<string>, from: string): number {
  let count = 0;
  let sinceMissed = FREE_EVERY;
  for (let day = from; ; day = addDays(day, -1)) {
    if (days.has(day)) {
      count += 1;
      sinceMissed += 1;
    } else if (sinceMissed >= FREE_EVERY - 1) {
      sinceMissed = 0;
    } else {
      return count;
    }
  }
}

// Today only extends the streak; it never breaks it while the day still goes.
export const currentStreak = (days: Set<string>, today: string): number =>
  streakBack(days, days.has(today) ? today : addDays(today, -1));

export const longestStreak = (days: Set<string>): number => [...days].reduce((best, day) => Math.max(best, days.has(addDays(day, 1)) ? 0 : streakBack(days, day)), 0);

export function longestRun(days: string[]): number {
  let best = 0;
  let run = 0;
  let previous = '';
  for (const day of [...days].sort()) {
    run = previous && addDays(previous, 1) === day ? run + 1 : 1;
    best = Math.max(best, run);
    previous = day;
  }
  return best;
}

// The longest run of back-to-back weeks, given the Mondays that count.
export function longestWeekRun(mondays: string[]): number {
  let best = 0;
  let run = 0;
  let previous = '';
  for (const monday of [...mondays].sort()) {
    run = previous && addDays(previous, 7) === monday ? run + 1 : 1;
    best = Math.max(best, run);
    previous = monday;
  }
  return best;
}

// ----------------------------------------------------------------- rewards
export const XP = { workout: 200, partWorkout: 80, proteinDay: 25, waterDay: 15, sleep: 10, weighIn: 5 } as const;

// Finishing what was planned is what pays, so extra sets earn nothing more and
// there is no reason to add junk ones.
export function workoutXp(s: Pick<HistorySession, 'ended' | 'sets' | 'plannedSets' | 'fixedXp'>): number {
  if (s.fixedXp !== null) return s.fixedXp;
  if (s.sets === 0) return 0;
  const finished = s.plannedSets ? s.sets >= s.plannedSets : s.ended;
  return finished ? XP.workout : XP.partWorkout;
}

export function totalXp(h: History, targets: Targets): number {
  return (
    h.sessions.reduce((sum, s) => sum + workoutXp(s), 0) +
    proteinDays(h, targets).length * XP.proteinDay +
    waterDays(h, targets).length * XP.waterDay +
    h.sleepDays.length * XP.sleep +
    h.weights.length * XP.weighIn
  );
}

// Level 2 costs 300 XP and each level after costs 100 more than the last.
// A full training week with targets hit is worth roughly 1,300.
const costOfLevel = (level: number) => 200 + 100 * level;

const RANKS: [number, string][] = [
  [20, 'Blood Wyrm'],
  [15, 'Dragon'],
  [10, 'Wyvern'],
  [5, 'Drake'],
  [2, 'Hatchling'],
  [1, 'Egg'],
];

export interface Level {
  level: number;
  rank: string;
  into: number; // XP earned inside this level
  needed: number; // XP this level takes
}

export function levelFor(xp: number): Level {
  let level = 1;
  let rest = xp;
  while (rest >= costOfLevel(level)) {
    rest -= costOfLevel(level);
    level += 1;
  }
  const rank = RANKS.find(([from]) => level >= from)?.[1] ?? 'Egg';
  return { level, rank, into: rest, needed: costOfLevel(level) };
}

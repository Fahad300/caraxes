// The daily score, 0 to 100, worked out from what you logged. The AI trainer
// explains it but never sets it, so the same day always gets the same score.
// Pure functions, tested in scripts/score.test.mjs.
import { estimatedOneRepMax } from './stats';

export interface PlannedLift {
  exerciseId: string;
  name: string;
  sets: number;
  repLow: number;
  repHigh: number;
}

export interface PlannedDay {
  id: string;
  name: string;
  lifts: PlannedLift[];
}

// What a day is measured against. Kept with the day once it is over (or once
// the plan is about to change), so later edits never rewrite an old score.
export interface DayBasis {
  scheduled: PlannedDay | null;
  proteinG: number | null;
  kcal: number | null;
  waterMl: number | null;
  supplements: number; // how many are on the list
  lean?: boolean; // a busy day: only training, protein and the weigh-in count
}

export interface LiftSet {
  exerciseId: string;
  name: string;
  weight: number;
  reps: number;
}

export interface DayLog {
  planned: PlannedDay | null; // what was trained, or was due; null on a rest day
  sets: LiftSet[];
  // Each lift's sets in its last few sessions before this day, newest first.
  before: Record<string, LiftSet[][]>;
  meals: number;
  proteinG: number;
  kcal: number | null; // null when nothing eaten carried calories
  waterMl: number;
  sleepMinutes: number | null;
  supplementsTaken: number;
  weighedIn?: boolean;
}

export type PartKey = 'training' | 'food' | 'water' | 'sleep' | 'supplements' | 'weight';

export interface ScorePart {
  key: PartKey;
  label: string;
  points: number;
  max: number;
  note: string;
}

export interface DayScore {
  score: number;
  parts: ScorePart[];
  restDay: boolean;
  lean?: boolean;
}

const WEIGHT: Record<PartKey, number> = { training: 40, food: 25, water: 15, sleep: 15, supplements: 5, weight: 5 };

const clamp = (n: number) => Math.min(1, Math.max(0, n));
const mean = (values: number[]) => values.reduce((a, b) => a + b, 0) / values.length;

// Loaded sets compare by estimated max; bodyweight sets by reps.
const bestMax = (sets: LiftSet[]) => Math.max(0, ...sets.map((s) => estimatedOneRepMax(s.weight, s.reps)));
const bestReps = (sets: LiftSet[]) => Math.max(0, ...sets.map((s) => s.reps));

// Today's best set against the average best of the last few sessions: 1.03 is
// 3% stronger. Null when there is nothing to compare with.
export function liftChange(today: LiftSet[], before: LiftSet[][] | undefined): number | null {
  if (!before?.length || !today.length) return null;
  const now = bestMax(today);
  const then = mean(before.map(bestMax));
  if (now > 0 && then > 0) return now / then;
  if (now > 0 || then > 0) return null; // loaded one time, bodyweight the other
  const reps = mean(before.map(bestReps));
  return reps > 0 ? bestReps(today) / reps : null;
}

export function setsByLift(sets: LiftSet[]): Map<string, LiftSet[]> {
  const map = new Map<string, LiftSet[]>();
  for (const s of sets) map.set(s.exerciseId, [...(map.get(s.exerciseId) ?? []), s]);
  return map;
}

// Sets done against sets planned. A lift that isn't in the plan stands in for
// one you left out, so swapping an exercise costs nothing.
function setsDone(planned: PlannedDay | null, byLift: Map<string, LiftSet[]>) {
  const total = planned?.lifts.reduce((sum, l) => sum + l.sets, 0) ?? 0;
  let done = 0;
  let others = 0;
  for (const [id, sets] of byLift) {
    const target = planned?.lifts.filter((l) => l.exerciseId === id).reduce((sum, l) => sum + l.sets, 0) ?? 0;
    if (target > 0) done += Math.min(target, sets.length);
    else others += sets.length;
  }
  return { total, done: Math.min(total, done + others) };
}

const STEADY = 1.01; // smaller changes than this are noise, not progress

function training(log: DayLog): { fraction: number; note: string } {
  const byLift = setsByLift(log.sets);
  const { total, done } = setsDone(log.planned, byLift);
  if (log.sets.length === 0) return { fraction: 0, note: `0 of ${total} sets` };

  let up = 0;
  const quality: number[] = [];
  for (const [id, sets] of byLift) {
    const change = liftChange(sets, log.before[id]);
    if (change !== null && change >= STEADY) up += 1;
    const plan = log.planned?.lifts.find((l) => l.exerciseId === id);
    const checks: number[] = [];
    // Matching your recent best is full marks; 20% below it is none.
    if (change !== null) checks.push(clamp((change - 0.8) / 0.2));
    if (plan) checks.push(sets.filter((s) => s.reps >= plan.repLow).length / sets.length);
    if (checks.length) quality.push(mean(checks));
  }

  const completion = total > 0 ? done / total : 1;
  const performance = quality.length ? mean(quality) : 1;
  const count = total > 0 ? `${done} of ${total} sets` : `${log.sets.length} sets`;
  return {
    // Turning up counts most. Quality is worth less when little was done.
    fraction: completion * (0.6 + 0.4 * performance),
    note: up > 0 ? `${count}, ${up} ${up === 1 ? 'lift' : 'lifts'} up` : count,
  };
}

function food(basis: DayBasis, log: DayLog): { fraction: number; note: string } | null {
  if (!basis.proteinG && !basis.kcal) return null;
  if (log.meals === 0) return { fraction: 0, note: 'Nothing logged' };
  const checks: [weight: number, fraction: number][] = [];
  const notes: string[] = [];
  if (basis.proteinG) {
    checks.push([0.6, clamp(log.proteinG / basis.proteinG)]);
    notes.push(`${Math.round(log.proteinG)} of ${basis.proteinG} g protein`);
  }
  if (basis.kcal && log.kcal !== null) {
    // Within 10% either way is on target; half off, or half over, is nothing.
    const off = Math.abs(log.kcal / basis.kcal - 1);
    checks.push([0.4, clamp(1 - (off - 0.1) / 0.4)]);
    notes.push(`${Math.round(log.kcal).toLocaleString('en-US')} of ${basis.kcal.toLocaleString('en-US')} kcal`);
  }
  if (!checks.length) return { fraction: 0, note: 'No calories logged' };
  const weight = checks.reduce((sum, [w]) => sum + w, 0);
  return { fraction: checks.reduce((sum, [w, f]) => sum + w * f, 0) / weight, note: notes.join(', ') };
}

function sleep(minutes: number | null): { fraction: number; note: string } {
  if (minutes === null) return { fraction: 0, note: 'Not logged' };
  const hours = minutes / 60;
  const note = `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
  // Seven to nine hours is full marks, four or less is none.
  if (hours < 7) return { fraction: clamp((hours - 4) / 3), note };
  return { fraction: hours <= 9 ? 1 : Math.max(0.7, 1 - (hours - 9) * 0.15), note };
}

const litres = (ml: number) => `${Number((ml / 1000).toFixed(2))}`;

// Shares 100 points between the parts that count today, in whole numbers.
function share(keys: PartKey[]): Record<string, number> {
  const total = keys.reduce((sum, k) => sum + WEIGHT[k], 0);
  const exact = keys.map((k) => ({ k, value: (WEIGHT[k] * 100) / total }));
  const out: Record<string, number> = Object.fromEntries(exact.map(({ k, value }) => [k, Math.floor(value)]));
  const left = 100 - Object.values(out).reduce((a, b) => a + b, 0);
  exact.sort((a, b) => (b.value % 1) - (a.value % 1));
  for (let i = 0; i < left; i += 1) out[exact[i].k] += 1;
  return out;
}

type Found = { key: PartKey; label: string; result: { fraction: number; note: string } | null };

export function dayScore(basis: DayBasis, log: DayLog): DayScore {
  const restDay = !log.planned?.lifts.length && log.sets.length === 0;
  const train: Found = { key: 'training', label: 'Training', result: restDay ? null : training(log) };
  const essentials: Found[] = [
    train,
    { key: 'food', label: 'Protein', result: food({ ...basis, kcal: null }, log) },
    { key: 'weight', label: 'Weigh-in', result: { fraction: log.weighedIn ? 1 : 0, note: log.weighedIn ? 'Logged' : 'Not logged' } },
  ];
  const everything: Found[] = [
    train,
    { key: 'food', label: 'Food', result: food(basis, log) },
    {
      key: 'water',
      label: 'Water',
      result: basis.waterMl
        ? { fraction: clamp(log.waterMl / basis.waterMl), note: `${litres(log.waterMl)} of ${litres(basis.waterMl)} L` }
        : null,
    },
    { key: 'sleep', label: 'Sleep', result: sleep(log.sleepMinutes) },
    {
      key: 'supplements',
      label: 'Supplements',
      result:
        basis.supplements > 0
          ? {
              fraction: clamp(log.supplementsTaken / basis.supplements),
              note: `${Math.min(log.supplementsTaken, basis.supplements)} of ${basis.supplements} taken`,
            }
          : null,
    },
  ];

  const found = basis.lean ? essentials : everything;
  const counted = found.filter((f) => f.result !== null);
  const max = share(counted.map((f) => f.key));
  const parts = counted.map(({ key, label, result }) => ({
    key,
    label,
    max: max[key],
    points: Math.round((result?.fraction ?? 0) * max[key]),
    note: result?.note ?? '',
  }));
  return { score: parts.reduce((sum, p) => sum + p.points, 0), parts, restDay, ...(basis.lean ? { lean: true } : {}) };
}

export const scoreWord = (score: number) =>
  score >= 85 ? 'Strong day' : score >= 65 ? 'Solid day' : score >= 40 ? 'Mixed day' : 'Slow day';

// Turns the raw logs into single days: what was planned, what was done, and
// the score that follows. Pure, tested in scripts/trainer.test.mjs.
import { dayScore, type DayBasis, type DayLog, type DayScore, type LiftSet, type PlannedDay } from '../score';
import { daysAgo } from '../stats';
import type { Unit } from '../units';

export interface RoutineEntry {
  id: string; // the exercise's place in the routine
  exerciseId: string;
  name: string;
  sets: number;
  repLow: number;
  repHigh: number;
}

export interface RoutineDayInfo {
  id: string;
  name: string;
  weekday: number | null; // 1 = Monday ... 7 = Sunday
  entries: RoutineEntry[];
}

export interface TrainerProfile {
  goal: string | null;
  targetWeightKg: number | null;
  targetDate: string | null;
  sessionMinutes: number | null;
  kcal: number | null;
  proteinLowG: number | null;
  proteinHighG: number | null;
  waterMl: number | null;
  unit?: Unit; // what they read weights in; the logs are in kg
}

export interface TrainerData {
  sessions: { id: string; routineDayId: string | null; name: string; day: string }[];
  sets: (LiftSet & { sessionId: string; loggedAt: string })[]; // oldest first
  foods: { day: string; label: string; proteinG: number; kcal: number | null }[];
  water: { day: string; ml: number }[];
  sleep: { day: string; minutes: number }[];
  weights: { day: string; kg: number }[]; // oldest first
  supplements: { id: string; name: string; dose: string | null; timing: string | null }[];
  supplementLogs: { id: string; day: string }[];
  kept: Record<string, DayBasis>;
  leanDays?: string[]; // busy days, scored on the essentials only
  routine: RoutineDayInfo[];
  profile: TrainerProfile;
}

export function weekdayOf(day: string): number {
  const [y, m, d] = day.split('-').map(Number);
  return ((new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7) + 1;
}

const planned = (day: RoutineDayInfo | undefined): PlannedDay | null =>
  day && day.entries.length > 0
    ? {
        id: day.id,
        name: day.name,
        lifts: day.entries.map(({ exerciseId, name, sets, repLow, repHigh }) => ({ exerciseId, name, sets, repLow, repHigh })),
      }
    : null;

// What a day is measured against, in the form that is kept.
export const plainBasis = (data: TrainerData, day: string): DayBasis =>
  data.kept[day] ?? {
    scheduled: planned(data.routine.find((d) => d.weekday === weekdayOf(day))),
    proteinG: data.profile.proteinLowG,
    kcal: data.profile.kcal,
    waterMl: data.profile.waterMl,
    supplements: data.supplements.length,
  };

export const basisFor = (data: TrainerData, day: string): DayBasis =>
  data.leanDays?.includes(day) ? { ...plainBasis(data, day), lean: true } : plainBasis(data, day);

export const daysWithLogs = (data: TrainerData): string[] => {
  const used = new Set(data.sets.map((s) => s.sessionId));
  return [
    ...new Set([
      ...[...data.foods, ...data.water, ...data.sleep, ...data.weights, ...data.supplementLogs].map((r) => r.day),
      ...data.sessions.filter((s) => used.has(s.id)).map((s) => s.day),
    ]),
  ].sort();
};

const SESSIONS_BACK = 3;

export function dayLog(data: TrainerData, day: string): DayLog {
  const sessions = data.sessions.filter((s) => s.day === day);
  const ids = new Set(sessions.map((s) => s.id));
  const sets = data.sets.filter((s) => ids.has(s.sessionId));
  const trained = sessions.filter((s) => sets.some((x) => x.sessionId === s.id));

  // Doing another day's workout is measured against that workout.
  const { scheduled } = basisFor(data, day);
  const other = trained.find((s) => s.routineDayId && s.routineDayId !== scheduled?.id);
  const didScheduled = trained.some((s) => s.routineDayId === scheduled?.id);
  const plan =
    other && !didScheduled ? (planned(data.routine.find((d) => d.id === other.routineDayId)) ?? scheduled) : scheduled;

  const dayOf = new Map(data.sessions.map((s) => [s.id, s.day]));
  const before: DayLog['before'] = {};
  for (const id of new Set(sets.map((s) => s.exerciseId))) {
    const bySession = new Map<string, LiftSet[]>();
    for (const s of data.sets) {
      if (s.exerciseId !== id || (dayOf.get(s.sessionId) ?? day) >= day) continue;
      bySession.set(s.sessionId, [...(bySession.get(s.sessionId) ?? []), s]);
    }
    before[id] = [...bySession.values()].reverse().slice(0, SESSIONS_BACK);
  }

  const foods = data.foods.filter((f) => f.day === day);
  const counted = foods.filter((f) => f.kcal !== null);
  return {
    planned: plan,
    sets,
    before,
    meals: foods.length,
    proteinG: foods.reduce((sum, f) => sum + f.proteinG, 0),
    kcal: counted.length ? counted.reduce((sum, f) => sum + (f.kcal ?? 0), 0) : null,
    waterMl: data.water.filter((w) => w.day === day).reduce((sum, w) => sum + w.ml, 0),
    sleepMinutes: data.sleep.find((s) => s.day === day)?.minutes ?? null,
    weighedIn: data.weights.some((w) => w.day === day),
    supplementsTaken: data.supplementLogs.filter((s) => s.day === day).length,
  };
}

export function hasLogs(data: TrainerData, day: string): boolean {
  return (
    data.foods.some((f) => f.day === day) ||
    data.water.some((w) => w.day === day) ||
    data.sleep.some((s) => s.day === day) ||
    data.weights.some((w) => w.day === day) ||
    data.supplementLogs.some((s) => s.day === day) ||
    data.sessions.some((s) => s.day === day && data.sets.some((x) => x.sessionId === s.id))
  );
}

export const scoreFor = (data: TrainerData, day: string): DayScore => dayScore(basisFor(data, day), dayLog(data, day));

// The last `count` days up to `day`, oldest first; null where nothing was logged.
export function recentScores(data: TrainerData, day: string, count = 7): { day: string; score: number | null }[] {
  return Array.from({ length: count }, (_, i) => {
    const key = daysAgo(day, count - 1 - i);
    return { day: key, score: hasLogs(data, key) ? scoreFor(data, key).score : null };
  });
}

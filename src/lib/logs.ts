// The logs as the screens and The Flame look back on them, read once and kept:
// a table is only gone through again after something in it changed.
import { bucketOf, exerciseMeta } from './exerciseMeta';
import { versionOf } from './local/store';
import type { DayBasis } from './score';
import type { HistorySession, HistorySet } from './stats';
import { supabase } from './supabase';

const kept = new Map<string, { version: string; value: Promise<unknown> }>();

function cached<T>(name: string, tables: string[], read: () => Promise<T>): Promise<T> {
  const version = versionOf(...tables);
  const known = kept.get(name);
  if (known?.version === version) return known.value as Promise<T>;
  const value = read();
  kept.set(name, { version, value });
  value.catch(() => kept.delete(name));
  return value;
}

type Answer<T> = PromiseLike<{ data: T | null; error: { message: string } | null }>;
async function rows<T>(request: Answer<T[]>): Promise<T[]> {
  const { data, error } = await request;
  if (error) throw error;
  return data ?? [];
}

const muscles = new Map<string, string | null>();
function muscleFor(id: string | null, name: string): string | null {
  const key = `${id}|${name}`;
  if (!muscles.has(key)) muscles.set(key, bucketOf(exerciseMeta(id, name).primaryMuscles[0]));
  return muscles.get(key) ?? null;
}

// Workouts and their sets. A set belongs to the day its workout began on, also
// when it was done after midnight. Warm-ups are left out: they count for
// nothing but the list in the workout itself.
export const readWorkouts = () =>
  cached('workouts', ['workout_sessions', 'set_logs'], async () => {
    const [sessions, logged] = await Promise.all([
      rows(supabase.from('workout_sessions').select('id, routine_day_id, day_name, logged_on, ended_at, planned_sets, xp_fixed')),
      rows(
        supabase
          .from('set_logs')
          .select('session_id, exercise_id, exercise_name, weight, reps, set_number, logged_at, warmup')
          .order('logged_at', { ascending: true })
      ),
    ]);
    const dayOf = new Map(sessions.map((s) => [s.id, s.logged_on]));
    const counts = new Map<string, number>();
    const sets: HistorySet[] = [];
    for (const s of logged) {
      const dateKey = dayOf.get(s.session_id);
      if (s.warmup || !dateKey) continue;
      counts.set(s.session_id, (counts.get(s.session_id) ?? 0) + 1);
      sets.push({
        exerciseKey: s.exercise_id ?? s.exercise_name,
        exerciseName: s.exercise_name,
        muscle: muscleFor(s.exercise_id, s.exercise_name),
        sessionId: s.session_id,
        dateKey,
        loggedAt: s.logged_at,
        weight: s.weight ?? 0,
        reps: s.reps ?? 0,
        setNumber: s.set_number,
      });
    }
    return {
      sets,
      sessions: sessions.map(
        (s): HistorySession => ({
          id: s.id,
          dateKey: s.logged_on,
          routineDayId: s.routine_day_id,
          name: s.day_name,
          ended: !!s.ended_at,
          sets: counts.get(s.id) ?? 0,
          plannedSets: s.planned_sets,
          fixedXp: s.xp_fixed,
        })
      ),
    };
  });

export interface DayTotal {
  proteinG?: number;
  waterMl?: number;
  sleepMinutes?: number;
  supplements?: number;
}

export const readDayTotals = () =>
  cached('totals', ['food_logs', 'water_logs', 'sleep_logs', 'supplement_logs'], async () => {
    const { data, error } = await supabase.rpc('day_totals');
    if (error) throw error;
    return data as unknown as Record<string, DayTotal>;
  });

export const readWeights = () =>
  cached('weights', ['weight_entries'], async () =>
    (await rows(supabase.from('weight_entries').select('logged_on, weight_kg').order('logged_on', { ascending: true }))).map((w) => ({
      dateKey: w.logged_on,
      kg: w.weight_kg,
    }))
  );

export const readFoods = () =>
  cached('foods', ['food_logs'], async () =>
    (await rows(supabase.from('food_logs').select('logged_on, label, protein_g, kcal').order('logged_at', { ascending: true }))).map((f) => ({
      day: f.logged_on,
      label: f.label,
      proteinG: f.protein_g,
      kcal: f.kcal,
    }))
  );

export const readSupplements = () =>
  cached('supplements', ['supplements'], () =>
    rows(
      supabase.from('supplements').select('id, name, dose, timing').eq('is_active', true).order('sort_order', { ascending: true })
    )
  );

export const readSupplementLogs = () =>
  cached('supplementLogs', ['supplement_logs'], async () =>
    (await rows(supabase.from('supplement_logs').select('supplement_id, taken_on'))).map((s) => ({ id: s.supplement_id, day: s.taken_on }))
  );

// What each past day is measured against, and the days you kept light.
export const readKept = () =>
  cached('kept', ['day_basis'], async () =>
    Object.fromEntries(
      (await rows(supabase.from('day_basis').select('day, basis'))).map((k) => [k.day, k.basis as unknown as DayBasis])
    )
  );
export const readLeanDays = () =>
  cached('lean', ['lean_days'], async () => (await rows(supabase.from('lean_days').select('day'))).map((d) => d.day));

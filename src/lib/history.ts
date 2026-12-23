import { useQuery } from '@tanstack/react-query';

import { bucketOf, exerciseMeta } from './exerciseMeta';
import type { History } from './stats';
import { supabase } from './supabase';
import { localDateKey } from './week';

const EMPTY: History = { sets: [], proteinByDay: {}, waterByDay: {}, weights: [], sleepDays: [], sleepMinutesByDay: {}, supplementDays: [] };

const muscles = new Map<string, string | null>();
function muscleFor(id: string | null, name: string): string | null {
  const key = `${id}|${name}`;
  if (!muscles.has(key)) muscles.set(key, bucketOf(exerciseMeta(id, name).primaryMuscles[0]));
  return muscles.get(key) ?? null;
}

function totalByDay<T extends { logged_on: string }>(rows: T[], amount: (row: T) => number) {
  const totals: Record<string, number> = {};
  for (const row of rows) totals[row.logged_on] = (totals[row.logged_on] ?? 0) + amount(row);
  return totals;
}

// Every log you've made, for the screens that look back over time. Any write
// in the app refreshes it (see queryClient.ts), so callers never have to.
export function useHistory() {
  const query = useQuery({
    queryKey: ['history'],
    queryFn: async (): Promise<History> => {
      const [sets, food, water, weights, sleep, supplements] = await Promise.all([
        supabase
          .from('set_logs')
          .select('session_id, exercise_id, exercise_name, weight, reps, logged_at')
          .order('logged_at', { ascending: true }),
        supabase.from('food_logs').select('logged_on, protein_g'),
        supabase.from('water_logs').select('logged_on, amount_ml'),
        supabase.from('weight_entries').select('logged_on, weight_kg').order('logged_on', { ascending: true }),
        supabase.from('sleep_logs').select('logged_on, duration_minutes'),
        supabase.from('supplement_logs').select('taken_on'),
      ]);
      const error = sets.error ?? food.error ?? water.error ?? weights.error ?? sleep.error ?? supplements.error;
      if (error) throw error;

      return {
        sets: (sets.data ?? []).map((s) => ({
          exerciseKey: s.exercise_id ?? s.exercise_name,
          exerciseName: s.exercise_name,
          muscle: muscleFor(s.exercise_id, s.exercise_name),
          sessionId: s.session_id,
          dateKey: localDateKey(new Date(s.logged_at)),
          loggedAt: s.logged_at,
          weight: s.weight ?? 0,
          reps: s.reps ?? 0,
        })),
        proteinByDay: totalByDay(food.data ?? [], (r) => r.protein_g),
        waterByDay: totalByDay(water.data ?? [], (r) => r.amount_ml),
        weights: (weights.data ?? []).map((w) => ({ dateKey: w.logged_on, kg: w.weight_kg })),
        sleepDays: (sleep.data ?? []).map((s) => s.logged_on),
        sleepMinutesByDay: totalByDay(sleep.data ?? [], (r) => r.duration_minutes),
        supplementDays: [...new Set((supplements.data ?? []).map((s) => s.taken_on))],
      };
    },
  });
  return { history: query.data ?? EMPTY, isPending: query.isPending };
}

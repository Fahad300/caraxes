import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useAuth } from './auth';
import { cleanLog, type MealSlot } from './meals';
import { daysAgo } from './stats';
import { supabase } from './supabase';
import { localDateKey } from './week';

// All reads and writes go through React Query so a log on one tab shows up on
// the others (mutations invalidate by key prefix). user_id is never sent on
// inserts: the column defaults to auth.uid() and row-level security enforces
// ownership.

export const todayKey = () => localDateKey(new Date());

// ------------------------------------------------------------------- meals
export function useFoodLogs(dateKey: string) {
  return useQuery({
    queryKey: ['foodLogs', dateKey],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('food_logs')
        .select('id, label, logged_at, meal_slot, quantity_g, protein_g, carbs_g, fat_g, kcal, food_id')
        .eq('logged_on', dateKey)
        .order('logged_at', { ascending: true });
      if (error) throw error;
      return data.map(cleanLog);
    },
  });
}

export function useRemoveFoodLog() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('food_logs').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['foodLogs'] }),
  });
}

// ------------------------------------------------------------------- water
export function useWaterLogs(dateKey: string) {
  return useQuery({
    queryKey: ['waterLogs', dateKey],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('water_logs')
        .select('id, amount_ml, logged_at')
        .eq('logged_on', dateKey)
        .order('logged_at', { ascending: false });
      if (error) throw error;
      return data;
    },
  });
}

export function useAddWater() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (amountMl: number) => {
      const { error } = await supabase
        .from('water_logs')
        .insert({ logged_on: todayKey(), amount_ml: amountMl });
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['waterLogs'] }),
  });
}

export function useRemoveWater() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('water_logs').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['waterLogs'] }),
  });
}

// ------------------------------------------------------------ supplements
export function useSupplements() {
  return useQuery({
    queryKey: ['supplements'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('supplements')
        .select('id, name, dose, timing, protein_g, sort_order, remind_after')
        .eq('is_active', true)
        .order('sort_order', { ascending: true });
      if (error) throw error;
      // Rows written by older versions of the app lack the reminder.
      return data.map((s) => ({ ...s, remind_after: s.remind_after ?? null }));
    },
  });
}

export function useSupplementLogs(dateKey: string) {
  return useQuery({
    queryKey: ['supplementLogs', dateKey],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('supplement_logs')
        .select('supplement_id')
        .eq('taken_on', dateKey);
      if (error) throw error;
      return new Set(data.map((r) => r.supplement_id));
    },
  });
}

// What was taken on each day since `dateKey`.
export function useSupplementLogsSince(dateKey: string) {
  return useQuery({
    queryKey: ['supplementLogs', 'since', dateKey],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('supplement_logs')
        .select('supplement_id, taken_on')
        .gte('taken_on', dateKey);
      if (error) throw error;
      return data;
    },
  });
}

// The meal a supplement is taken after, or null for no reminder of its own.
export function useRemindAfter() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, meal }: { id: string; meal: MealSlot | null }) => {
      const { error } = await supabase.from('supplements').update({ remind_after: meal }).eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['supplements'] }),
  });
}

export function useToggleSupplement() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { supplementId: string; taken: boolean; dateKey: string }) => {
      if (input.taken) {
        const { error } = await supabase
          .from('supplement_logs')
          .delete()
          .eq('supplement_id', input.supplementId)
          .eq('taken_on', input.dateKey);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('supplement_logs')
          .insert({ supplement_id: input.supplementId, taken_on: input.dateKey });
        if (error) throw error;
      }
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['supplementLogs'] }),
  });
}

// Everything that is left, in one tap; untick what you skipped.
export function useTakeAll() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { ids: string[]; dateKey: string }) => {
      const { error } = await supabase
        .from('supplement_logs')
        .upsert(input.ids.map((id) => ({ supplement_id: id, taken_on: input.dateKey })), { onConflict: 'supplement_id,taken_on' });
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['supplementLogs'] }),
  });
}

export function useAddSupplement() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { name: string; dose: string | null; timing: string | null; sortOrder: number }) => {
      const { error } = await supabase.from('supplements').insert({
        name: input.name.trim(),
        dose: input.dose,
        timing: input.timing,
        sort_order: input.sortOrder,
      });
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['supplements'] }),
  });
}

// Removing a supplement archives it: it leaves the checklist, but past
// "taken" history stays.
export function useArchiveSupplement() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('supplements').update({ is_active: false }).eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['supplements'] }),
  });
}

// ------------------------------------------------------------------ weight
export function useWeights(limit = 60) {
  return useQuery({
    queryKey: ['weights', limit],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('weight_entries')
        .select('id, logged_on, weight_kg')
        .order('logged_on', { ascending: false })
        .limit(limit);
      if (error) throw error;
      return data;
    },
  });
}

export function useLogWeight() {
  const queryClient = useQueryClient();
  const { session } = useAuth();
  return useMutation({
    mutationFn: async (weightKg: number) => {
      const userId = session?.user.id;
      if (!userId) throw new Error('Not signed in');
      // One entry per day: logging again the same day replaces it.
      const { error } = await supabase
        .from('weight_entries')
        .upsert(
          { user_id: userId, logged_on: todayKey(), weight_kg: weightKg },
          { onConflict: 'user_id,logged_on' }
        );
      if (error) throw error;
    },
    onSuccess: () => invalidateWeight(queryClient),
  });
}

export function useDeleteWeight() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('weight_entries').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => invalidateWeight(queryClient),
  });
}

// The history list and "latest weight" (home, profile) are separate queries.
export function invalidateWeight(queryClient: ReturnType<typeof useQueryClient>) {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: ['weights'] }),
    queryClient.invalidateQueries({ queryKey: ['latestWeight'] }),
  ]);
}

// ----------------------------------------------------------------- workout
// How long after your last set a workout from before midnight is still the one
// you are doing.
const STILL_GOING_MS = 4 * 60 * 60_000;

// The workout new sets of a routine day go into: today's latest, or one begun
// yesterday that is still going, which stays on the day it began.
export async function sessionFor(dayId: string, now = new Date()): Promise<string | null> {
  const today = localDateKey(now);
  const { data, error } = await supabase
    .from('workout_sessions')
    .select('id, logged_on, started_at, ended_at')
    .eq('routine_day_id', dayId)
    .gte('logged_on', daysAgo(today, 1))
    .lte('logged_on', today)
    .order('started_at', { ascending: false });
  if (error) throw error;
  const todays = data.find((s) => s.logged_on === today);
  if (todays) return todays.id;
  const latest = data[0];
  if (!latest) return null;
  const { data: sets, error: setsError } = await supabase
    .from('set_logs')
    .select('logged_at')
    .eq('session_id', latest.id)
    .order('logged_at', { ascending: false })
    .limit(1);
  if (setsError) throw setsError;
  const active = Math.max(...[latest.started_at, latest.ended_at, sets[0]?.logged_at].map((at) => (at ? Date.parse(at) : 0)));
  return now.getTime() - active < STILL_GOING_MS ? latest.id : null;
}

export async function createSession(input: { dayName: string; routineDayId: string | null; plannedSets?: number | null }) {
  const { data, error } = await supabase
    .from('workout_sessions')
    .insert({
      day_name: input.dayName,
      routine_day_id: input.routineDayId,
      logged_on: todayKey(),
      planned_sets: input.plannedSets ?? null,
    })
    .select('id, started_at')
    .single();
  if (error) throw error;
  return data;
}

export interface SetInput {
  sessionId: string;
  exerciseId: string;
  exerciseName: string;
  setNumber: number;
  weight: number; // kg
  reps: number;
  unit?: string; // what it was typed in
  warmup?: boolean;
}

// One record per workout, exercise and set number: saving a set again changes
// it, and a second tap can't store it twice.
export async function saveSetLog(input: SetInput) {
  const { error } = await supabase.from('set_logs').upsert(
    {
      session_id: input.sessionId,
      exercise_id: input.exerciseId,
      exercise_name: input.exerciseName,
      set_number: input.setNumber,
      weight: input.weight,
      reps: input.reps,
      ...(input.unit ? { unit: input.unit } : {}),
      ...(input.warmup === undefined ? {} : { warmup: input.warmup }),
    },
    { onConflict: 'session_id,exercise_id,set_number' }
  );
  if (error) throw error;
}

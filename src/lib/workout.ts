import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { createSession, saveSetLog, sessionFor, todayKey, type SetInput } from './data';
import type { Json } from './database.types';
import { readWorkouts } from './logs';
import { daysAgo } from './stats';
import { supabase } from './supabase';
import { weekBounds } from './week';

// What has been logged for one routine day, read from the database so leaving
// and re-opening the workout shows the same sets, swaps and rest timer.
export interface LoggedSetRow {
  id: string;
  exercise_id: string | null;
  exercise_name: string;
  set_number: number;
  weight: number | null;
  reps: number | null;
  warmup: boolean;
}

export type Swaps = Record<string, { exerciseId: string; name: string }>;

export interface DaySession {
  id: string;
  loggedOn: string;
  startedAt: string;
  endedAt: string | null;
  sets: LoggedSetRow[];
  swaps: Swaps; // by place in the routine, for this workout only
  extraSets: Record<string, number>;
  rest: { endsAt: string; total: number; alertId: string | null } | null;
}

// Warm-ups are numbered from here, so they never take a planned set's number.
export const WARMUP_FROM = 100;

export function useDaySession(dayId: string | undefined) {
  const dateKey = todayKey();
  return useQuery({
    queryKey: ['daySession', dayId, dateKey],
    enabled: !!dayId,
    // Midnight changes the key, not the workout you are in.
    placeholderData: (previous, query) => (query?.queryKey[1] === dayId ? previous : undefined),
    queryFn: async (): Promise<DaySession | null> => {
      const id = await sessionFor(dayId as string);
      if (!id) return null;
      const [{ data: session, error }, { data: sets, error: setsError }] = await Promise.all([
        supabase
          .from('workout_sessions')
          .select('id, logged_on, started_at, ended_at, swaps, extra_sets, rest_ends_at, rest_total, rest_alert_id')
          .eq('id', id)
          .single(),
        supabase
          .from('set_logs')
          .select('id, exercise_id, exercise_name, set_number, weight, reps, warmup')
          .eq('session_id', id)
          .order('logged_at', { ascending: true }),
      ]);
      if (error) throw error;
      if (setsError) throw setsError;
      return {
        id: session.id,
        loggedOn: session.logged_on,
        startedAt: session.started_at,
        endedAt: session.ended_at,
        sets,
        swaps: (session.swaps ?? {}) as Swaps,
        extraSets: (session.extra_sets ?? {}) as Record<string, number>,
        rest: session.rest_ends_at
          ? { endsAt: session.rest_ends_at, total: session.rest_total ?? 0, alertId: session.rest_alert_id }
          : null,
      };
    },
  });
}

// A workout begun before midnight and not finished: still the one to go back to.
export function useOpenSession() {
  const today = todayKey();
  return useQuery({
    queryKey: ['daySession', 'open', today],
    queryFn: async (): Promise<{ dayId: string; sets: number } | null> => {
      const { data, error } = await supabase
        .from('workout_sessions')
        .select('id, routine_day_id, ended_at')
        .eq('logged_on', daysAgo(today, 1))
        .order('started_at', { ascending: false });
      if (error) throw error;
      const { sessions } = await readWorkouts();
      for (const s of data) {
        const sets = sessions.find((x) => x.id === s.id)?.sets ?? 0;
        if (s.ended_at || !s.routine_day_id || !sets) continue;
        if ((await sessionFor(s.routine_day_id)) === s.id) return { dayId: s.routine_day_id, sets };
      }
      return null;
    },
  });
}

// Sets logged this week per exercise for one routine day, whichever date they
// were done on. Keyed under weekProgress so the same writes refresh both.
export function useWeekSets(dayId: string | undefined) {
  const { start, end } = weekBounds();
  return useQuery({
    queryKey: ['weekProgress', 'sets', dayId, start],
    enabled: !!dayId,
    queryFn: async (): Promise<Record<string, number>> => {
      const { sessions, sets } = await readWorkouts();
      const ids = new Set(sessions.filter((s) => s.routineDayId === dayId && s.dateKey >= start && s.dateKey <= end).map((s) => s.id));
      const counts: Record<string, number> = {};
      for (const s of sets) if (ids.has(s.sessionId)) counts[s.exerciseKey] = (counts[s.exerciseKey] ?? 0) + 1;
      return counts;
    },
  });
}

function useInvalidateWorkout() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ['daySession'] }),
      queryClient.invalidateQueries({ queryKey: ['weekProgress'] }),
      queryClient.invalidateQueries({ queryKey: ['lastExerciseSets'] }),
    ]);
}

export interface WorkoutDay {
  id: string;
  name: string;
  plannedSets: number;
}
type Session = Pick<DaySession, 'id' | 'sets'> | null | undefined;

const ensureSession = async (day: WorkoutDay, session: Session) =>
  session?.id ?? (await createSession({ dayName: day.name, routineDayId: day.id, plannedSets: day.plannedSets })).id;

// Saves one set, starting the day's workout if there isn't one yet. A set that
// already has a record is changed in place, so there is never a moment without
// it. Returns the workout's id.
export function useLogSet() {
  const invalidate = useInvalidateWorkout();
  return useMutation({
    mutationFn: async ({ day, session, ...set }: { day: WorkoutDay; session: Session } & Omit<SetInput, 'sessionId'>) => {
      const sessionId = await ensureSession(day, session);
      if (session && !session.sets.length) {
        // Opened earlier by a swap; the clock starts with the first set.
        const { error } = await supabase
          .from('workout_sessions')
          .update({ started_at: new Date().toISOString(), logged_on: todayKey(), planned_sets: day.plannedSets })
          .eq('id', sessionId);
        if (error) throw error;
      }
      await saveSetLog({ sessionId, ...set });
      return sessionId;
    },
    onSuccess: invalidate,
  });
}

export function useRemoveSet() {
  const invalidate = useInvalidateWorkout();
  return useMutation({
    mutationFn: async (setId: string) => {
      const { error } = await supabase.from('set_logs').delete().eq('id', setId);
      if (error) throw error;
    },
    onSuccess: invalidate,
  });
}

// Swaps and added sets, kept with the workout so they are still there after
// leaving it. The routine itself never changes.
export function useChangeSession() {
  const invalidate = useInvalidateWorkout();
  return useMutation({
    mutationFn: async (input: { day: WorkoutDay; session: Session; swaps?: Swaps; extraSets?: Record<string, number> }) => {
      const id = await ensureSession(input.day, input.session);
      const { error } = await supabase
        .from('workout_sessions')
        .update({
          ...(input.swaps ? { swaps: input.swaps as unknown as Json } : {}),
          ...(input.extraSets ? { extra_sets: input.extraSets as unknown as Json } : {}),
        })
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: invalidate,
  });
}

// Marks the session finished, which stops its clock. Logging another set
// afterwards still works; finishing again moves the end time.
export function useFinishSession() {
  const invalidate = useInvalidateWorkout();
  return useMutation({
    mutationFn: async (sessionId: string) => {
      const { error } = await supabase
        .from('workout_sessions')
        .update({ ended_at: new Date().toISOString() })
        .eq('id', sessionId);
      if (error) throw error;
    },
    onSuccess: invalidate,
  });
}

export interface LastSet {
  setNumber: number;
  weight: number | null;
  reps: number | null;
}

export interface LastPerformance {
  loggedAt: string;
  day: string;
  sets: LastSet[];
  best: number; // the heaviest you ever logged, in kg
}

// The most recent earlier session's sets for one exercise, in set order: what
// the session screen fills in each set's weight and reps from. The session in
// progress is left out, or "last time" would become today as soon as the first
// set is logged.
export function useLastPerformance(exerciseId: string | undefined, currentSessionId: string | undefined) {
  return useQuery({
    queryKey: ['lastExerciseSets', exerciseId],
    enabled: !!exerciseId,
    queryFn: async () => (await readWorkouts()).sets.filter((s) => s.exerciseKey === exerciseId),
    select: (sets): LastPerformance | null => {
      const prior = sets.filter((s) => s.sessionId !== currentSessionId);
      const latest = prior.at(-1);
      if (!latest) return null;
      return {
        loggedAt: latest.loggedAt,
        day: latest.dateKey,
        sets: prior
          .filter((s) => s.sessionId === latest.sessionId)
          .map((s) => ({ setNumber: s.setNumber, weight: s.weight, reps: s.reps }))
          .sort((a, b) => a.setNumber - b.setNumber),
        best: Math.max(...prior.map((s) => s.weight)),
      };
    },
  });
}

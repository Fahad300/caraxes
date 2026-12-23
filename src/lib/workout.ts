import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { createSession, deleteSetLog, insertSetLog, todayKey } from './data';
import { supabase } from './supabase';
import { weekBounds } from './week';

// What has been logged today for one routine day, read from the database so
// leaving and re-opening the workout screen shows the same sets. The day's
// latest session today is the one new sets are added to.
export interface LoggedSetRow {
  id: string;
  exercise_id: string | null;
  exercise_name: string;
  set_number: number;
  weight: number | null;
  reps: number | null;
}

export interface DaySession {
  id: string;
  startedAt: string;
  endedAt: string | null;
  sets: LoggedSetRow[];
}

export function useDaySession(dayId: string | undefined) {
  const dateKey = todayKey();
  return useQuery({
    queryKey: ['daySession', dayId, dateKey],
    enabled: !!dayId,
    queryFn: async (): Promise<DaySession | null> => {
      const { data: session, error } = await supabase
        .from('workout_sessions')
        .select('id, started_at, ended_at')
        .eq('routine_day_id', dayId as string)
        .eq('logged_on', dateKey)
        .order('started_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      if (!session) return null;

      const { data: sets, error: setsError } = await supabase
        .from('set_logs')
        .select('id, exercise_id, exercise_name, set_number, weight, reps')
        .eq('session_id', session.id)
        .order('logged_at', { ascending: true });
      if (setsError) throw setsError;

      return { id: session.id, startedAt: session.started_at, endedAt: session.ended_at, sets };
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
      const { data: sessions, error } = await supabase
        .from('workout_sessions')
        .select('id')
        .eq('routine_day_id', dayId as string)
        .gte('logged_on', start)
        .lte('logged_on', end);
      if (error) throw error;

      const counts: Record<string, number> = {};
      for (const session of sessions) {
        const { data: sets, error: setsError } = await supabase
          .from('set_logs')
          .select('exercise_id')
          .eq('session_id', session.id);
        if (setsError) throw setsError;
        for (const s of sets) if (s.exercise_id) counts[s.exercise_id] = (counts[s.exercise_id] ?? 0) + 1;
      }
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

// Logs one set, starting today's session for the day if there isn't one yet.
export function useLogSet() {
  const invalidate = useInvalidateWorkout();
  return useMutation({
    mutationFn: async (input: {
      day: { id: string; name: string };
      session: DaySession | null | undefined;
      exerciseId: string;
      exerciseName: string;
      setNumber: number;
      weight: number;
      reps: number;
    }) => {
      const sessionId =
        input.session?.id ??
        (await createSession({ dayName: input.day.name, routineDayId: input.day.id })).id;
      await insertSetLog({
        sessionId,
        exerciseId: input.exerciseId,
        exerciseName: input.exerciseName,
        setNumber: input.setNumber,
        weight: input.weight,
        reps: input.reps,
      });
    },
    onSuccess: invalidate,
  });
}

export function useUndoSet() {
  const invalidate = useInvalidateWorkout();
  return useMutation({
    mutationFn: (setId: string) => deleteSetLog(setId),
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
  sets: LastSet[];
}

// The most recent prior session's sets for one exercise, in set order - what
// the session screen autofills each set's weight/reps from. Looks at a
// generous window of recent logs and keeps only the latest session's own
// sets, since the local store has no server-side "latest session" query.
// The session in progress is left out, or "last time" would become today as
// soon as the first set is logged.
export function useLastPerformance(exerciseId: string | undefined, currentSessionId: string | undefined) {
  return useQuery({
    queryKey: ['lastExerciseSets', exerciseId],
    enabled: !!exerciseId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('set_logs')
        .select('session_id, set_number, weight, reps, logged_at')
        .eq('exercise_id', exerciseId as string)
        .order('logged_at', { ascending: false })
        .limit(120);
      if (error) throw error;
      return data;
    },
    select: (rows): LastPerformance | null => {
      const prior = rows.filter((s) => s.session_id !== currentSessionId);
      if (!prior.length) return null;
      return {
        loggedAt: prior[0].logged_at,
        sets: prior
          .filter((s) => s.session_id === prior[0].session_id)
          .map((s) => ({ setNumber: s.set_number, weight: s.weight, reps: s.reps }))
          .sort((a, b) => a.setNumber - b.setNumber),
      };
    },
  });
}

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { createSession, deleteSetLog, insertSetLog, todayKey } from './data';
import { supabase } from './supabase';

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
        .select('id, started_at')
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

      return { id: session.id, startedAt: session.started_at, sets };
    },
  });
}

function useInvalidateWorkout() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ['daySession'] }),
      queryClient.invalidateQueries({ queryKey: ['weekProgress'] }),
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

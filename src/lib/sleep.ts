import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useAuth } from './auth';
import { supabase } from './supabase';
import { localDateKey } from './week';

export const todayKey = () => localDateKey(new Date());

export interface SleepLog {
  id: string;
  logged_on: string;
  bed_time: string;
  wake_time: string;
  duration_minutes: number;
}

export function useSleepLogs(days: number) {
  return useQuery({
    queryKey: ['sleepLogs', days],
    queryFn: async (): Promise<SleepLog[]> => {
      const { data, error } = await supabase
        .from('sleep_logs')
        .select('id, logged_on, bed_time, wake_time, duration_minutes')
        .order('logged_on', { ascending: false })
        .limit(days);
      if (error) throw error;
      return data;
    },
  });
}

export function useLatestSleep() {
  return useQuery({
    queryKey: ['sleepLogs', 'latest'],
    queryFn: async (): Promise<SleepLog | null> => {
      const { data, error } = await supabase
        .from('sleep_logs')
        .select('id, logged_on, bed_time, wake_time, duration_minutes')
        .order('logged_on', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });
}

// hour/minute for each, both read as times on the night ending `loggedOn`
// (the wake-up date). Bed time is assumed to be the night before whenever
// its clock time is later than wake time - the normal overnight case.
export function computeSleep(
  loggedOn: string,
  bed: { hour: number; minute: number },
  wake: { hour: number; minute: number }
): { bedTime: string; wakeTime: string; durationMinutes: number } {
  const wakeDate = new Date(`${loggedOn}T00:00:00`);
  wakeDate.setHours(wake.hour, wake.minute, 0, 0);

  const bedDate = new Date(wakeDate);
  const bedIsPriorNight = bed.hour > wake.hour || (bed.hour === wake.hour && bed.minute > wake.minute);
  if (bedIsPriorNight) bedDate.setDate(bedDate.getDate() - 1);
  bedDate.setHours(bed.hour, bed.minute, 0, 0);

  const durationMinutes = Math.round((wakeDate.getTime() - bedDate.getTime()) / 60000);
  return { bedTime: bedDate.toISOString(), wakeTime: wakeDate.toISOString(), durationMinutes };
}

export function useLogSleep() {
  const { session } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      loggedOn: string;
      bed: { hour: number; minute: number };
      wake: { hour: number; minute: number };
    }) => {
      const { bedTime, wakeTime, durationMinutes } = computeSleep(input.loggedOn, input.bed, input.wake);
      if (durationMinutes <= 0 || durationMinutes > 20 * 60) {
        throw new Error('That bed and wake time don\u2019t make a realistic night of sleep.');
      }
      const { error } = await supabase.from('sleep_logs').upsert(
        {
          user_id: session?.user.id ?? '', // or the night is added again instead of replaced
          logged_on: input.loggedOn,
          bed_time: bedTime,
          wake_time: wakeTime,
          duration_minutes: durationMinutes,
        },
        { onConflict: 'user_id,logged_on' }
      );
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['sleepLogs'] }),
  });
}

export function useDeleteSleep() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('sleep_logs').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['sleepLogs'] }),
  });
}

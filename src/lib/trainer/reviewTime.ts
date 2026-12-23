import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';

import { reviewMinute, type ReviewReminder } from '../plan';
import { useProfile } from '../profile';
import { supabase } from '../supabase';
import { minuteOfDay } from '../time';
import { useNow, usePlan } from '../usePlan';
import { localDateKey } from '../week';

export const reviewKey = (day: string) => `day:${day}`;

// What the end-of-day reminder needs: undefined while loading, null when off.
export function useReviewReminder(): ReviewReminder | null | undefined {
  const profile = useProfile().data;
  const { data: done } = useQuery({
    queryKey: ['trainerNotes', 'reviewed'],
    queryFn: async () => {
      const { data, error } = await supabase.from('trainer_notes').select('key, created_at').ilike('key', 'day:%');
      if (error) throw error;
      return Object.fromEntries(data.map((n) => [n.key.slice('day:'.length), n.created_at]));
    },
  });
  // Profiles saved before the trainer existed have neither setting.
  const on = profile?.review_remind ?? true;
  const minute = profile?.review_minute ?? null;
  return useMemo(() => {
    if (!profile || !done) return undefined;
    return on ? { minute, done } : null;
  }, [profile, done, on, minute]);
}

// When today ends, and whether it already has.
export function useDayEnd() {
  const plan = usePlan();
  const now = useNow();
  const own = useProfile().data?.review_minute ?? null;
  const day = localDateKey(now);
  const minute = plan ? reviewMinute(plan, day, own) : null;
  return { minute, over: minute !== null && minuteOfDay(now) >= minute };
}

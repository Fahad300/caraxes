import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useState } from 'react';
import { AppState } from 'react-native';

import { useFoodLogs, useSupplementLogsSince, useSupplements } from './data';
import { daysAgo } from './stats';
import { nextEntry, planFor, type Plan, type PlanChange, type PlanItem } from './plan';
import { useActiveRoutine } from './routine';
import { supabase } from './supabase';
import { minuteOfDay } from './time';
import { useBedtime } from './useBedtime';
import { useToday } from './useToday';
import { localDateKey, todayWeekday } from './week';

// The current time, refreshed every half minute and when the app comes back.
export function useNow(): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const tick = () => setNow(new Date());
    const timer = setInterval(tick, 30_000);
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') tick();
    });
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, []);
  return now;
}

// Your activities, what changed on single days, and what you train when.
export function usePlan(): Plan | undefined {
  const routine = useActiveRoutine().data;
  const today = useToday();
  const finished = today.done;
  const day = localDateKey(new Date());
  const logs = useFoodLogs(day).data;
  const bedtime = useBedtime(daysAgo(day, 1)).data;
  const supplements = useSupplements().data;
  const taken = useSupplementLogsSince(daysAgo(day, 1)).data;

  const { data } = useQuery({
    queryKey: ['plan'],
    queryFn: async () => {
      const [items, changes] = await Promise.all([
        supabase.from('plan_items').select('id, title, kind, minute, weekdays, remind'),
        supabase.from('plan_changes').select('item_id, day, minute, status'),
      ]);
      const error = items.error ?? changes.error;
      if (error) throw error;
      return { items: (items.data ?? []) as PlanItem[], changes: (changes.data ?? []) as PlanChange[] };
    },
  });

  return useMemo(() => {
    if (!data || !bedtime || !supplements || !taken) return undefined;
    const workouts: Plan['workouts'] = {};
    for (const d of routine?.days ?? []) {
      if (d.weekday !== null && d.exercises.length > 0) workouts[d.weekday] = d.focus ?? d.name;
    }
    const eaten = logs && { day, logs };
    const rest = { workouts, eaten, bedtime: bedtime.items, ticks: { logs: bedtime.logs, supplements, taken } };
    if (!finished) return { ...data, ...rest };

    // Finishing the workout ticks off the gym by itself.
    const changes = data.changes.filter((c) => c.day !== day || !isWorkout(data.items, c.item_id));
    for (const item of data.items.filter((i) => i.kind === 'workout')) {
      const own = data.changes.find((c) => c.day === day && c.item_id === item.id);
      changes.push({ item_id: item.id, day, minute: own?.minute ?? null, status: 'done' });
    }
    return { items: data.items, changes, ...rest };
  }, [data, routine, finished, day, logs, bedtime, supplements, taken]);
}

const isWorkout = (items: PlanItem[], id: string) => items.some((i) => i.id === id && i.kind === 'workout');

// Today's activities and the one that is up next.
export function useTodayPlan() {
  const plan = usePlan();
  const now = useNow();
  const day = localDateKey(now);
  const weekday = todayWeekday(now);
  const entries = useMemo(() => (plan ? planFor(plan, day, weekday) : []), [plan, day, weekday]);
  const nowMinute = minuteOfDay(now);
  return { ready: !!plan, day, entries, nowMinute, next: nextEntry(entries, nowMinute) };
}

function usePlanMutation<T>(write: (input: T) => Promise<{ error: { message: string } | null }>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: T) => {
      const { error } = await write(input);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['plan'] }),
  });
}

// A new activity has no id yet.
export type PlanItemInput = Omit<PlanItem, 'id'> & { id?: string };

export const useSavePlanItem = () =>
  usePlanMutation(async ({ id, ...fields }: PlanItemInput) =>
    id ? supabase.from('plan_items').update(fields).eq('id', id) : supabase.from('plan_items').insert(fields)
  );

export const useDeletePlanItem = () =>
  usePlanMutation(async (id: string) => supabase.from('plan_items').delete().eq('id', id));

// Changes one activity on one day only.
export const useChangePlanDay = () =>
  usePlanMutation(async (change: Pick<PlanChange, 'item_id' | 'day'> & Partial<PlanChange>) =>
    supabase.from('plan_changes').upsert(change, { onConflict: 'item_id,day' })
  );

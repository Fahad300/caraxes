import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import type { BedtimeItem, BedtimeLog } from './bedtime';
import { supabase } from './supabase';

// The bedtime list, and what was ticked on it since `from`.
export function useBedtime(from: string) {
  return useQuery({
    queryKey: ['bedtime', from],
    queryFn: async () => {
      const [items, logs] = await Promise.all([
        supabase
          .from('bedtime_items')
          .select('id, title, opens, supplement_id, weekdays, sort_order')
          .order('sort_order', { ascending: true }),
        supabase.from('bedtime_logs').select('item_id, day').gte('day', from),
      ]);
      const error = items.error ?? logs.error;
      if (error) throw error;
      return { items: (items.data ?? []) as BedtimeItem[], logs: (logs.data ?? []) as BedtimeLog[] };
    },
  });
}

function useBedtimeMutation<T>(write: (input: T) => PromiseLike<{ error: { message: string } | null }>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: T) => {
      const { error } = await write(input);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['bedtime'] }),
  });
}

// For an item that isn't on your supplement list; those are ticked there.
export const useTickBedtime = () =>
  useBedtimeMutation(({ id, day, done }: { id: string; day: string; done: boolean }) =>
    done
      ? supabase.from('bedtime_logs').upsert({ item_id: id, day }, { onConflict: 'item_id,day' })
      : supabase.from('bedtime_logs').delete().eq('item_id', id).eq('day', day)
  );

export const useAddBedtimeItem = () =>
  useBedtimeMutation((item: Omit<BedtimeItem, 'id'>) => supabase.from('bedtime_items').insert(item));

export const useBedtimeDays = () =>
  useBedtimeMutation(({ id, weekdays }: { id: string; weekdays: number[] | null }) =>
    supabase.from('bedtime_items').update({ weekdays }).eq('id', id)
  );

export const useRemoveBedtimeItem = () =>
  useBedtimeMutation((id: string) => supabase.from('bedtime_items').delete().eq('id', id));

// Everything left on tonight's list, supplements included, in one go.
export function useFinishBedtime() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ day, items, supplements }: { day: string; items: string[]; supplements: string[] }) => {
      const [own, taken] = await Promise.all([
        supabase.from('bedtime_logs').upsert(items.map((id) => ({ item_id: id, day })), { onConflict: 'item_id,day' }),
        supabase
          .from('supplement_logs')
          .upsert(supplements.map((id) => ({ supplement_id: id, taken_on: day })), { onConflict: 'supplement_id,taken_on' }),
      ]);
      const error = own.error ?? taken.error;
      if (error) throw error;
    },
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ['bedtime'] }),
        queryClient.invalidateQueries({ queryKey: ['supplementLogs'] }),
      ]),
  });
}

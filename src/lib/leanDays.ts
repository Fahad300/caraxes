import { useMutation, useQueryClient } from '@tanstack/react-query';

import { supabase } from './supabase';

// A busy day: only the workout, protein and the weigh-in count.
export function useSetLean() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ day, lean }: { day: string; lean: boolean }) => {
      const { error } = lean
        ? await supabase.from('lean_days').upsert({ day }, { onConflict: 'day' })
        : await supabase.from('lean_days').delete().eq('day', day);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['history'] }),
  });
}

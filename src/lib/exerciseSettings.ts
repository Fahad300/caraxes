import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { supabase } from './supabase';

// What you set for one exercise: its plus and minus step, and whether the
// number is one dumbbell or both.
export type LoadAs = 'hand' | 'total';

export interface ExerciseSettings {
  stepKg: number | null;
  loadAs: LoadAs | null;
}

const NONE: ExerciseSettings = { stepKg: null, loadAs: null };

export function useExerciseSettings(exerciseId: string | undefined): ExerciseSettings {
  const { data } = useQuery({
    queryKey: ['exerciseSettings', exerciseId],
    enabled: !!exerciseId,
    queryFn: async (): Promise<ExerciseSettings> => {
      const { data: row, error } = await supabase
        .from('exercise_settings')
        .select('step_kg, load_as')
        .eq('exercise_id', exerciseId as string)
        .maybeSingle();
      if (error) throw error;
      return row ? { stepKg: row.step_kg, loadAs: row.load_as as LoadAs | null } : NONE;
    },
  });
  return data ?? NONE;
}

export function useSaveExerciseSettings(exerciseId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (patch: { step_kg?: number; load_as?: LoadAs }) => {
      const { error } = await supabase
        .from('exercise_settings')
        .upsert({ exercise_id: exerciseId as string, ...patch }, { onConflict: 'exercise_id' });
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['exerciseSettings', exerciseId] }),
  });
}

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useAuth } from './auth';
import { forgetLock } from './appLock';
import type { Database, Json } from './database.types';
import { forgetMedia } from './mediaFiles';
import { clearOnboardingDraft } from './onboarding';
import { removeAllPhotos } from './photoFiles';
import { supabase } from './supabase';
import { removeKey } from './trainer/key';

export type Profile = Database['public']['Tables']['profiles']['Row'];

export function useProfile() {
  const { session } = useAuth();
  const userId = session?.user.id;

  return useQuery({
    queryKey: ['profile', userId],
    enabled: !!userId,
    queryFn: async (): Promise<Profile | null> => {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId as string)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });
}

// Your most recent weight entry. Current weight is not a profile column; it
// is whatever you last logged.
export function useLatestWeight() {
  const { session } = useAuth();
  const userId = session?.user.id;

  return useQuery({
    queryKey: ['latestWeight', userId],
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('weight_entries')
        .select('weight_kg, logged_on')
        .order('logged_on', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });
}

export type ProfileUpdate = Pick<
  Database['public']['Tables']['profiles']['Update'],
  | 'display_name'
  | 'sex'
  | 'date_of_birth'
  | 'height_cm'
  | 'goal_type'
  | 'target_weight_kg'
  | 'target_date'
  | 'activity_level'
  | 'session_minutes'
  | 'calorie_target'
  | 'protein_target_low_g'
  | 'protein_target_high_g'
  | 'water_target_ml'
  | 'week_start'
  | 'default_rest_seconds'
  | 'review_remind'
  | 'review_minute'
  | 'photo'
  | 'weight_unit'
  | 'ai_consent_at'
  | 'ai_auto'
>;

// Plain table update. The age and target-date rules live in
// complete_onboarding() and the profile screen's validation, not in column
// constraints, so callers must validate first.
export function useUpdateProfile() {
  const queryClient = useQueryClient();
  const { session } = useAuth();
  return useMutation({
    mutationFn: async (patch: ProfileUpdate) => {
      const userId = session?.user.id;
      if (!userId) throw new Error('Not signed in');
      const { error } = await supabase.from('profiles').update(patch).eq('id', userId);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['profile'] }),
  });
}

// Permanently erases all local data. Irreversible. The profile refetch this
// triggers finds no onboarded_at, so the route guard sends you back to
// onboarding on its own.
export function useDeleteAccount() {
  const { session } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const userId = session?.user.id;
      const { error } = await supabase.rpc('delete_my_account');
      if (error) throw error;
      await removeKey();
      removeAllPhotos();
      forgetMedia();

      try {
        forgetLock();
        localStorage.removeItem(`caraxes:seeded:${userId}`);
        localStorage.removeItem('caraxes:last-backup');
      } catch {
        // best effort
      }
      clearOnboardingDraft(userId);
    },
    // Everything, or the app would go on showing what was erased: The Flame as
    // connected, for one.
    onSuccess: () => queryClient.invalidateQueries(),
  });
}

// Saves a second pass through setup. Everything you've logged stays: the weight
// is only recorded when given, and the routine only changes when given.
export function useRedoOnboarding() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { profile: Json; weightKg: number | null; weightDate: string; seed: Json }) => {
      const { error } = await supabase.rpc('redo_onboarding', {
        p: input.profile,
        weight_kg: input.weightKg,
        weight_date: input.weightDate,
        seed: input.seed,
      });
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries(),
  });
}

// Finishes onboarding in one database transaction (profile fields, first
// weight entry, default program and supplements, onboarded flag).
export function useCompleteOnboarding() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { profile: Json; weightKg: number; weightDate: string; seed: Json }) => {
      const { error } = await supabase.rpc('complete_onboarding', {
        p: input.profile,
        weight_kg: input.weightKg,
        weight_date: input.weightDate,
        seed: input.seed,
      });
      if (error) throw error;
    },
    // Returning this promise makes the mutation (and mutateAsync) wait for
    // the refetch to land before settling, so callers can navigate right
    // after awaiting it without racing the guard that reads this query.
    // Everything is refreshed because the routine and weight are new too.
    onSuccess: () => queryClient.invalidateQueries(),
  });
}

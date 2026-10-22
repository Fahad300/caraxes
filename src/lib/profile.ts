import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useAuth } from './auth';
import type { Database, Json } from './database.types';
import { clearOnboardingDraft } from './onboarding';
import { supabase } from './supabase';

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

// Permanently deletes the signed-in account and all of its data
// (delete_my_account() cascades from the auth user). Irreversible.
export function useDeleteAccount() {
  const { session } = useAuth();
  return useMutation({
    mutationFn: async () => {
      const userId = session?.user.id;
      const { error } = await supabase.rpc('delete_my_account');
      if (error) throw error;

      // The user no longer exists server-side, so end the session locally
      // without calling the server (it would reject the deleted user's token).
      // The route gate then returns to the welcome screen.
      try {
        localStorage.removeItem(`caraxes:seeded:${userId}`);
      } catch {
        // best effort
      }
      clearOnboardingDraft(userId);
      await supabase.auth.signOut({ scope: 'local' });
    },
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
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['profile'] }),
  });
}

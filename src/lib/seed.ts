import { useQuery } from '@tanstack/react-query';

import { useAuth } from './auth';
import { SPLITS, type SplitDay } from './splits';
import { SUPPLEMENT_STACK } from './supplements';
import { supabase } from './supabase';
import { restSecondsByPhase } from './theme';
import type { Json } from './database.types';

const DEFAULT_SPLIT = { name: SPLITS[0].title, days: SPLITS[0].build() };

// Your chosen split and the supplement stack, in the shape the
// seed_default_data() function expects.
export function buildSeedPayload(split: { name: string; days: SplitDay[] } = DEFAULT_SPLIT): Json {
  return {
    routine: {
      name: split.name,
      days: split.days.map((day) => ({
        id: day.key,
        name: day.name.trim(),
        weekday: day.weekday,
        focus: day.focus,
        cardio_finisher: day.cardioFinisher,
        exercises: day.exercises.map((e) => ({
          name: e.name,
          phase: e.phase,
          sets: e.sets,
          rep_low: e.repLow,
          rep_high: e.repHigh,
          rest_seconds: e.restSeconds === undefined ? (restSecondsByPhase[e.phase] ?? null) : e.restSeconds,
          per_side: e.perSide,
        })),
      })),
    },
    supplements: SUPPLEMENT_STACK.map((s) => ({
      name: s.name,
      dose: s.dose,
      timing: s.timing,
      protein_g: 0,
    })),
  };
}

const seededFlagKey = (userId: string) => `caraxes:seeded:${userId}`;

function readFlag(key: string): boolean {
  try {
    return localStorage.getItem(key) === '1';
  } catch {
    return false;
  }
}

function writeFlag(key: string) {
  try {
    localStorage.setItem(key, '1');
  } catch {
    // The flag is only an offline shortcut; the server call is idempotent.
  }
}

// Ensures the signed-in account has its program and supplements. The server
// function is atomic and a no-op once seeded; the local flag just lets the app
// start offline after the first successful run.
export function useEnsureSeeded() {
  const { session } = useAuth();
  const userId = session?.user.id;

  return useQuery({
    queryKey: ['seeded', userId],
    enabled: !!userId,
    staleTime: Infinity,
    queryFn: async () => {
      const flagKey = seededFlagKey(userId as string);
      if (readFlag(flagKey)) return true;
      const { error } = await supabase.rpc('seed_default_data', { payload: buildSeedPayload() });
      if (error) throw error;
      writeFlag(flagKey);
      return true;
    },
  });
}

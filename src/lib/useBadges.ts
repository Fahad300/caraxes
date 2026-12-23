import { useMemo } from 'react';

import { badges, earnedOn } from './badges';
import { useHistory } from './history';
import { useProfile } from './profile';
import type { Targets } from './stats';

// Your targets in the form the reward rules read them.
export function useTargets(): Targets {
  const profile = useProfile().data;
  const proteinG = profile?.protein_target_low_g ?? null;
  const waterMl = profile?.water_target_ml ?? null;
  const weightKg = profile?.target_weight_kg ?? null;
  return useMemo(() => ({ proteinG, waterMl, weightKg }), [proteinG, waterMl, weightKg]);
}

export function useBadges() {
  const { history } = useHistory();
  const targets = useTargets();
  return useMemo(() => badges(history, targets), [history, targets]);
}

// The day you earned a badge, or null while you haven't.
export function useEarnedOn(id: string): string | null {
  const { history } = useHistory();
  const targets = useTargets();
  return useMemo(() => earnedOn(id, history, targets), [id, history, targets]);
}

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo } from 'react';

import { celebrate, isFresh } from './badgeParty';
import { badges, earnedOn, isEarned, withAwards } from './badges';
import { useHistory } from './history';
import { useProfile } from './profile';
import type { Targets } from './stats';
import { supabase } from './supabase';

// Your targets in the form the reward rules read them.
export function useTargets(): Targets {
  const profile = useProfile().data;
  const proteinG = profile?.protein_target_low_g ?? null;
  const waterMl = profile?.water_target_ml ?? null;
  const weightKg = profile?.target_weight_kg ?? null;
  return useMemo(() => ({ proteinG, waterMl, weightKg }), [proteinG, waterMl, weightKg]);
}

const AWARDS = ['badgeAwards'];

function useAwards() {
  return useQuery({
    queryKey: AWARDS,
    queryFn: async (): Promise<Record<string, string>> => {
      const { data, error } = await supabase.from('badge_awards').select('badge_id, earned_on');
      if (error) throw error;
      return Object.fromEntries(data.map((a) => [a.badge_id, a.earned_on]));
    },
  });
}

export function useBadges() {
  const { history } = useHistory();
  const targets = useTargets();
  const awards = useAwards().data;
  return useMemo(() => withAwards(badges(history, targets), awards ?? {}), [history, targets, awards]);
}

// Long enough to take back a slip before it counts, short enough that the badge
// still belongs to what you just did.
const SETTLE_MS = 3000;

// Keeps every badge from the moment it is earned, and brings it up on screen.
// Mounted once.
export function BadgeKeeper() {
  const queryClient = useQueryClient();
  const { history, isPending } = useHistory();
  const targets = useTargets();
  const awards = useAwards().data;
  const profile = useProfile().data;
  const old = !!profile?.old_rewards;
  const profileId = profile?.id;

  useEffect(() => {
    if (isPending || !awards || !profileId) return;
    const timer = setTimeout(async () => {
      const found = [false, ...(old ? [true] : [])].flatMap((rule) =>
        badges(history, targets, rule)
          .filter((b) => isEarned(b) && !awards[b.id])
          .map((b) => ({ badge_id: b.id, earned_on: earnedOn(b.id, history, targets, rule) }))
      );
      const rows = found.filter((a): a is { badge_id: string; earned_on: string } => !!a.earned_on);
      if (rows.length) await supabase.from('badge_awards').upsert(rows, { onConflict: 'badge_id' });
      if (old) {
        await supabase.from('profiles').update({ old_rewards: false }).eq('id', profileId);
        await queryClient.invalidateQueries({ queryKey: ['profile'] });
      }
      if (!rows.length) return;
      await queryClient.invalidateQueries({ queryKey: AWARDS });
      if (!old) celebrate(rows.filter((r) => isFresh(r.earned_on)).map((r) => r.badge_id));
    }, old ? 0 : SETTLE_MS);
    return () => clearTimeout(timer);
  }, [history, isPending, targets, awards, old, profileId, queryClient]);
  return null;
}

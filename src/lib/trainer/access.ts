import { useMutation, useQueryClient } from '@tanstack/react-query';

import { useProfile, useUpdateProfile } from '../profile';
import { ageOn } from '../targets';
import { localDateKey } from '../week';
import { removeKey } from './key';

export const FLAME_AGE = 18;

// The Flame is for adults: Google's terms for its free AI ask for 18 or over.
export function useFlameAllowed(): boolean {
  const born = useProfile().data?.date_of_birth;
  return !!born && ageOn(born, localDateKey(new Date())) >= FLAME_AGE;
}

export function useConsent() {
  const profile = useProfile().data;
  const update = useUpdateProfile();
  return {
    given: !!profile?.ai_consent_at,
    auto: profile?.ai_auto ?? true, // notes and reviews that write themselves
    saving: update.isPending,
    give: () => update.mutate({ ai_consent_at: new Date().toISOString() }),
    setAuto: (on: boolean) => update.mutate({ ai_auto: on }),
  };
}

// Taking consent back also removes the key, so nothing can be sent.
export function useWithdraw() {
  const queryClient = useQueryClient();
  const update = useUpdateProfile();
  return useMutation({
    mutationFn: async () => {
      await removeKey();
      await update.mutateAsync({ ai_consent_at: null });
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['trainerKey'] }),
  });
}

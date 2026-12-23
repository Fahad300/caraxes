import { router } from 'expo-router';
import { useState } from 'react';

import { OptionCard, OptionGroup, type OutlineIconName } from '../../components/onboarding/OptionCard';
import { StepLayout } from '../../components/StepLayout';
import { useOnboarding } from '../../lib/onboarding';
import { SPLITS, type SplitDay, type SplitId } from '../../lib/splits';

const ICONS: Record<SplitId, OutlineIconName> = {
  current: 'checkmark-done-outline',
  'upper-lower-5': 'flame-outline',
  'upper-lower-4': 'swap-vertical-outline',
  'ppl-3': 'barbell-outline',
  'ppl-6': 'repeat-outline',
  'full-body-3': 'body-outline',
  'body-part-5': 'calendar-outline',
  custom: 'create-outline',
};

// Step 4 of 7. Picks a starting point; the next step makes it yours.
export default function SplitStep() {
  const { draft, saved, update } = useOnboarding();
  const [error, setError] = useState<string | null>(null);

  function choose(splitId: SplitId, build: () => SplitDay[]) {
    setError(null);
    // Tapping the current choice again must not throw away your changes to it.
    if (splitId !== draft.splitId) update({ splitId, splitDays: build() });
  }

  function next() {
    if (!draft.splitId) return setError('Choose a split, or build your own.');
    router.push('/onboarding/customise');
  }

  return (
    <StepLayout
      step={4}
      total={7}
      title="Your split"
      subtitle="How do you want to divide your training week? You can change every day of it next."
      error={error}
      onNext={next}
    >
      <OptionGroup label="Workout split">
        {saved?.splitId ? (
          <OptionCard
            title="Keep my split"
            description={`${saved.splitDays.length} days. The one you have now`}
            icon={ICONS.current}
            selected={draft.splitId === 'current'}
            onPress={() => choose('current', () => saved.splitDays)}
          />
        ) : null}
        {SPLITS.map((split) => (
          <OptionCard
            key={split.id}
            title={split.title}
            description={split.description}
            icon={ICONS[split.id]}
            selected={draft.splitId === split.id}
            onPress={() => choose(split.id, split.build)}
          />
        ))}
      </OptionGroup>
    </StepLayout>
  );
}

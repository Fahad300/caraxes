import { router } from 'expo-router';
import { useState } from 'react';

import { NumberStepper } from '../../components/onboarding/NumberStepper';
import { OptionCard, OptionGroup, type OutlineIconName } from '../../components/onboarding/OptionCard';
import { StepLayout } from '../../components/StepLayout';
import { LIMITS, useOnboarding } from '../../lib/onboarding';
import type { ActivityLevel } from '../../lib/targets';

const LEVELS: { value: ActivityLevel; title: string; description: string; icon: OutlineIconName }[] = [
  { value: 'sedentary', title: 'Mostly sitting', description: 'Desk job, little walking, outside of training', icon: 'desktop-outline' },
  { value: 'light', title: 'Lightly active', description: 'On your feet some of the day, or regular walks', icon: 'walk-outline' },
  { value: 'moderate', title: 'Active', description: 'On your feet most of the day', icon: 'footsteps-outline' },
  { value: 'very_active', title: 'Very active', description: 'Physical job or a lot of daily movement', icon: 'flash-outline' },
];

// Step 3 of 7. Activity is the day outside the gym; the workouts themselves
// are already accounted for by the formula's multipliers.
export default function TrainingStep() {
  const { draft, update } = useOnboarding();
  const [error, setError] = useState<string | null>(null);

  function next() {
    if (!draft.activityLevel) return setError('Choose the option that best describes your day.');
    setError(null);
    router.push('/onboarding/split');
  }

  return (
    <StepLayout
      step={3}
      total={7}
      title="Your training"
      subtitle="How active are you outside of training? This is the biggest factor in your calorie target."
      error={error}
      onNext={next}
    >
      <OptionGroup label="Activity level">
        {LEVELS.map((level) => (
          <OptionCard
            key={level.value}
            title={level.title}
            description={level.description}
            icon={level.icon}
            selected={draft.activityLevel === level.value}
            onPress={() => update({ activityLevel: level.value })}
          />
        ))}
      </OptionGroup>

      <NumberStepper
        label="Session length"
        value={draft.sessionMinutes}
        min={LIMITS.sessionMinutes[0]}
        max={LIMITS.sessionMinutes[1]}
        step={15}
        unit="min"
        onChange={(sessionMinutes) => update({ sessionMinutes })}
      />
    </StepLayout>
  );
}

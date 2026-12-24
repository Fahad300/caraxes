import { router } from 'expo-router';
import { useState } from 'react';

import { DateField } from '../../components/DateField';
import { OptionCard, OptionGroup, type OutlineIconName } from '../../components/onboarding/OptionCard';
import { ChipGroup } from '../../components/onboarding/ChipGroup';
import { StepLayout } from '../../components/StepLayout';
import { WeightField } from '../../components/WeightField';
import { LIMITS, inRange, parseNumber, useOnboarding } from '../../lib/onboarding';
import type { GoalType } from '../../lib/targets';
import { rangeText } from '../../lib/units';
import { localDateKey } from '../../lib/week';

const GOALS: { value: GoalType; title: string; description: string; icon: OutlineIconName }[] = [
  { value: 'fat_loss', title: 'Lose fat', description: 'Eat below maintenance while keeping muscle', icon: 'trending-down-outline' },
  { value: 'bulk', title: 'Build muscle', description: 'Eat above maintenance to gain size', icon: 'trending-up-outline' },
  { value: 'recomp', title: 'Recomposition', description: 'Lose fat and build muscle at about the same weight', icon: 'swap-horizontal-outline' },
  { value: 'maintain', title: 'Maintain', description: 'Stay where you are', icon: 'remove-outline' },
];

// Step 2 of 7. Current weight is saved as your first weight entry, not as a
// profile setting. A target weight only matters for fat loss and bulking.
export default function GoalStep() {
  const { draft, update } = useOnboarding();
  const [error, setError] = useState<string | null>(null);

  const needsTarget = draft.goalType === 'fat_loss' || draft.goalType === 'bulk';

  function next() {
    if (!draft.goalType) return setError('Choose a goal.');

    const weight = parseNumber(draft.weightKg);
    if (!inRange(weight, LIMITS.weightKg)) {
      return setError(`Enter your current weight, ${rangeText(LIMITS.weightKg, draft.unit)}.`);
    }

    if (needsTarget) {
      const target = parseNumber(draft.targetWeightKg);
      if (!inRange(target, LIMITS.weightKg)) {
        return setError(`Enter a target weight, ${rangeText(LIMITS.weightKg, draft.unit)}.`);
      }
      if (draft.goalType === 'fat_loss' && target >= weight) {
        return setError('For fat loss, your target weight should be below your current weight.');
      }
      if (draft.goalType === 'bulk' && target <= weight) {
        return setError('For building muscle, your target weight should be above your current weight.');
      }
      if (draft.targetDate && draft.targetDate <= localDateKey(new Date())) {
        return setError('Pick a target date in the future, or leave it empty.');
      }
    }

    setError(null);
    router.push('/onboarding/training');
  }

  return (
    <StepLayout
      step={2}
      total={7}
      title="Your goal"
      subtitle="Your target date is optional. Without one we'll use a steady, sustainable pace."
      error={error}
      onNext={next}
    >
      <OptionGroup label="Goal">
        {GOALS.map((goal) => (
          <OptionCard
            key={goal.value}
            title={goal.title}
            description={goal.description}
            icon={goal.icon}
            selected={draft.goalType === goal.value}
            onPress={() => update({ goalType: goal.value })}
          />
        ))}
      </OptionGroup>

      <ChipGroup
        label="Weights in"
        options={[
          { value: 'kg', label: 'Kilograms' },
          { value: 'lb', label: 'Pounds' },
        ]}
        value={draft.unit}
        onChange={(unit) => update({ unit })}
      />
      <WeightField
        label="Current weight"
        kg={draft.weightKg}
        unit={draft.unit}
        onChange={(weightKg) => update({ weightKg })}
        placeholderKg={84}
      />

      {needsTarget ? (
        <>
          <WeightField
            label="Target weight"
            kg={draft.targetWeightKg}
            unit={draft.unit}
            onChange={(targetWeightKg) => update({ targetWeightKg })}
            placeholderKg={80}
          />
          <DateField
            label="Target date (optional)"
            value={draft.targetDate}
            onChange={(targetDate) => update({ targetDate })}
          />
        </>
      ) : null}
    </StepLayout>
  );
}

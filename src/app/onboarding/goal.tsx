import { router } from 'expo-router';
import { useState } from 'react';

import { DateField } from '../../components/DateField';
import { OptionCard } from '../../components/OptionCard';
import { StepLayout } from '../../components/StepLayout';
import { TextField } from '../../components/TextField';
import { LIMITS, inRange, parseNumber, useOnboarding } from '../../lib/onboarding';
import type { GoalType } from '../../lib/targets';
import { localDateKey } from '../../lib/week';

const GOALS: { value: GoalType; title: string; description: string }[] = [
  { value: 'fat_loss', title: 'Lose fat', description: 'Eat below maintenance while keeping muscle' },
  { value: 'bulk', title: 'Build muscle', description: 'Eat above maintenance to gain size' },
  { value: 'recomp', title: 'Recomposition', description: 'Lose fat and build muscle at about the same weight' },
  { value: 'maintain', title: 'Maintain', description: 'Stay where you are' },
];

// Step 2 of 5. Current weight is saved as your first weight entry, not as a
// profile setting. A target weight only matters for fat loss and bulking.
export default function GoalStep() {
  const { draft, update } = useOnboarding();
  const [error, setError] = useState<string | null>(null);

  const needsTarget = draft.goalType === 'fat_loss' || draft.goalType === 'bulk';

  function next() {
    if (!draft.goalType) return setError('Choose a goal.');

    const weight = parseNumber(draft.weightKg);
    if (!inRange(weight, LIMITS.weightKg)) return setError('Enter your current weight in kg, between 30 and 300.');

    if (needsTarget) {
      const target = parseNumber(draft.targetWeightKg);
      if (!inRange(target, LIMITS.weightKg)) return setError('Enter a target weight in kg, between 30 and 300.');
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
      total={5}
      title="Your goal"
      subtitle="Your target date is optional. Without one we'll use a steady, sustainable pace."
      error={error}
      onNext={next}
    >
      {GOALS.map((goal) => (
        <OptionCard
          key={goal.value}
          title={goal.title}
          description={goal.description}
          selected={draft.goalType === goal.value}
          onPress={() => update({ goalType: goal.value })}
        />
      ))}

      <TextField
        label="Current weight (kg)"
        value={draft.weightKg}
        onChangeText={(weightKg) => update({ weightKg })}
        placeholder="e.g. 84.5"
        keyboardType="decimal-pad"
        returnKeyType="done"
      />

      {needsTarget ? (
        <>
          <TextField
            label="Target weight (kg)"
            value={draft.targetWeightKg}
            onChangeText={(targetWeightKg) => update({ targetWeightKg })}
            placeholder="e.g. 80"
            keyboardType="decimal-pad"
            returnKeyType="done"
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

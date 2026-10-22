import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { OptionCard } from '../../components/OptionCard';
import { Stepper } from '../../components/Stepper';
import { StepLayout } from '../../components/StepLayout';
import { LIMITS, useOnboarding } from '../../lib/onboarding';
import type { ActivityLevel } from '../../lib/targets';
import { functional, radius, spacing } from '../../lib/theme';

const LEVELS: { value: ActivityLevel; title: string; description: string }[] = [
  { value: 'sedentary', title: 'Mostly sitting', description: 'Desk job, little walking, outside of training' },
  { value: 'light', title: 'Lightly active', description: 'On your feet some of the day, or regular walks' },
  { value: 'moderate', title: 'Active', description: 'On your feet most of the day' },
  { value: 'very_active', title: 'Very active', description: 'Physical job or a lot of daily movement' },
];

// Step 3 of 5. Activity is the day outside the gym; the workouts themselves
// are already accounted for by the formula's multipliers.
export default function TrainingStep() {
  const { draft, update } = useOnboarding();
  const [error, setError] = useState<string | null>(null);

  function next() {
    if (!draft.activityLevel) return setError('Choose the option that best describes your day.');
    setError(null);
    router.push('/onboarding/targets');
  }

  return (
    <StepLayout
      step={3}
      total={5}
      title="Your training"
      subtitle="How active are you outside of training? This is the biggest factor in your calorie target."
      error={error}
      onNext={next}
    >
      {LEVELS.map((level) => (
        <OptionCard
          key={level.value}
          title={level.title}
          description={level.description}
          selected={draft.activityLevel === level.value}
          onPress={() => update({ activityLevel: level.value })}
        />
      ))}

      <View style={styles.box}>
        <Stepper
          label="Session length"
          value={draft.sessionMinutes}
          min={LIMITS.sessionMinutes[0]}
          max={LIMITS.sessionMinutes[1]}
          step={15}
          format={(v) => `${v} min`}
          onChange={(sessionMinutes) => update({ sessionMinutes })}
        />
      </View>

      <Text style={styles.note}>
        Your Upper / Lower split (Monday to Friday) is set up for you. You can change it any time.
      </Text>
    </StepLayout>
  );
}

const styles = StyleSheet.create({
  box: {
    padding: spacing.md,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: functional.border,
    backgroundColor: functional.elevated,
  },
  note: { color: functional.textDim, fontSize: 14, lineHeight: 20 },
});

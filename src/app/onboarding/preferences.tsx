import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { OptionCard } from '../../components/OptionCard';
import { StepLayout } from '../../components/StepLayout';
import { Stepper } from '../../components/Stepper';
import { useAuth } from '../../lib/auth';
import {
  LIMITS,
  clearOnboardingDraft,
  parseNumber,
  useOnboarding,
  type Draft,
} from '../../lib/onboarding';
import { useCompleteOnboarding } from '../../lib/profile';
import { buildSeedPayload } from '../../lib/seed';
import { functional, radius, spacing } from '../../lib/theme';
import { localDateKey } from '../../lib/week';

const WEEK_STARTS = [
  { value: 1, title: 'Monday' },
  { value: 6, title: 'Saturday' },
  { value: 7, title: 'Sunday' },
];

function toPayload(draft: Draft) {
  const withTarget = draft.goalType === 'fat_loss' || draft.goalType === 'bulk';
  return {
    display_name: draft.displayName.trim() || null,
    sex: draft.sex,
    date_of_birth: draft.dateOfBirth,
    height_cm: parseNumber(draft.heightCm),
    goal_type: draft.goalType,
    target_weight_kg: withTarget ? parseNumber(draft.targetWeightKg) : null,
    target_date: withTarget && draft.targetDate ? draft.targetDate : null,
    activity_level: draft.activityLevel,
    session_minutes: draft.sessionMinutes,
    calorie_target: parseNumber(draft.calories),
    protein_target_low_g: parseNumber(draft.proteinLowG),
    protein_target_high_g: parseNumber(draft.proteinHighG),
    water_target_ml: parseNumber(draft.waterMl),
    week_start: draft.weekStart,
    default_rest_seconds: draft.restSeconds,
  };
}

// Step 5 of 5. Finishing saves everything in one go; if it fails nothing is
// half-saved and you can simply try again.
export default function PreferencesStep() {
  const { draft, update } = useOnboarding();
  const { session } = useAuth();
  const complete = useCompleteOnboarding();
  const [error, setError] = useState<string | null>(null);

  function finish() {
    const weightKg = parseNumber(draft.weightKg);
    if (weightKg === null || !draft.calories) {
      setError('Some earlier answers are missing. Go back and check each step.');
      return;
    }
    setError(null);
    complete.mutate(
      {
        profile: toPayload(draft),
        weightKg,
        weightDate: localDateKey(new Date()),
        seed: buildSeedPayload(),
      },
      {
        // Nothing to navigate: the profile now says "onboarded", and the root
        // route gate moves the user to Home on its own.
        onSuccess: () => clearOnboardingDraft(session?.user.id),
        onError: (e) => setError(e.message),
      }
    );
  }

  return (
    <StepLayout
      step={5}
      total={5}
      title="Preferences"
      subtitle="You can change these later in your profile."
      error={error}
      nextLabel="Finish setup"
      nextLoading={complete.isPending}
      onNext={finish}
    >
      {WEEK_STARTS.map((option) => (
        <OptionCard
          key={option.value}
          title={`Week starts on ${option.title}`}
          selected={draft.weekStart === option.value}
          onPress={() => update({ weekStart: option.value })}
        />
      ))}

      <View style={styles.box}>
        <Stepper
          label="Default rest timer"
          value={draft.restSeconds}
          min={LIMITS.restSeconds[0]}
          max={LIMITS.restSeconds[1]}
          step={15}
          format={(v) => `${v} s`}
          onChange={(restSeconds) => update({ restSeconds })}
        />
      </View>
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
});

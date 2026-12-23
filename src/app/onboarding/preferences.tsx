import { useState } from 'react';

import { ChipGroup } from '../../components/onboarding/ChipGroup';
import { NumberStepper } from '../../components/onboarding/NumberStepper';
import { StepLayout } from '../../components/StepLayout';
import { useAuth } from '../../lib/auth';
import {
  LIMITS,
  clearOnboardingDraft,
  parseNumber,
  useOnboarding,
  type Draft,
} from '../../lib/onboarding';
import { useCompleteOnboarding, useRedoOnboarding } from '../../lib/profile';
import { buildSeedPayload } from '../../lib/seed';
import { setSetupOpen } from '../../lib/setup';
import { splitTitle } from '../../lib/splits';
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

// Step 7 of 7. Finishing saves everything in one go; if it fails nothing is
// half-saved and you can simply try again.
export default function PreferencesStep() {
  const { draft, saved, update } = useOnboarding();
  const { session } = useAuth();
  const complete = useCompleteOnboarding();
  const redo = useRedoOnboarding();
  const [error, setError] = useState<string | null>(null);

  async function finish() {
    const weightKg = parseNumber(draft.weightKg);
    if (weightKg === null || !draft.calories || draft.splitDays.length === 0) {
      setError('Some earlier answers are missing. Go back and check each step.');
      return;
    }
    setError(null);
    const seed = buildSeedPayload({ name: splitTitle(draft.splitId), days: draft.splitDays });
    try {
      if (saved) {
        // Only what you changed: an untouched weight is not a new weigh-in,
        // and an untouched routine stays exactly as it is.
        await redo.mutateAsync({
          profile: toPayload(draft),
          weightKg: draft.weightKg === saved.weightKg ? null : weightKg,
          weightDate: localDateKey(new Date()),
          seed: draft.splitDays === saved.splitDays ? null : seed,
        });
        setSetupOpen(false);
        return;
      }
      await complete.mutateAsync({
        profile: toPayload(draft),
        weightKg,
        weightDate: localDateKey(new Date()),
        seed,
      });
      clearOnboardingDraft(session?.user.id);
      // No navigation here: the mutation refetches the profile, and the root
      // layout's guard swaps onboarding for Home once it reads onboarded_at.
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  return (
    <StepLayout
      step={7}
      total={7}
      title="Preferences"
      subtitle="You can change these later in your profile."
      error={error}
      nextLabel={saved ? 'Save changes' : 'Finish setup'}
      nextLoading={complete.isPending || redo.isPending}
      onNext={finish}
    >
      <ChipGroup
        label="Week starts on"
        options={WEEK_STARTS.map((o) => ({ value: o.value, label: o.title }))}
        value={draft.weekStart}
        onChange={(weekStart) => update({ weekStart })}
      />

      <NumberStepper
        label="Default rest timer"
        value={draft.restSeconds}
        min={LIMITS.restSeconds[0]}
        max={LIMITS.restSeconds[1]}
        step={15}
        unit="s"
        onChange={(restSeconds) => update({ restSeconds })}
      />
    </StepLayout>
  );
}

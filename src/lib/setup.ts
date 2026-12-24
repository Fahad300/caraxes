import { useSyncExternalStore } from 'react';

import { localDateKey } from './week';
import { EMPTY_DRAFT, targetInputs, type Draft } from './onboarding';
import { useLatestWeight, useProfile, type Profile } from './profile';
import { useActiveRoutine, type Routine } from './routine';
import { newKey } from './splits';
import type { ActivityLevel, GoalType, Sex } from './targets';
import { asUnit } from './units';

// Going through setup again after it was finished. While this is on, the root
// layout lets the onboarding screens open over the app; turning it off closes
// them. Nothing is saved until the last step.
let open = false;
const listeners = new Set<() => void>();

export function setSetupOpen(next: boolean) {
  open = next;
  listeners.forEach((notify) => notify());
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export const useSetupOpen = () => useSyncExternalStore(subscribe, () => open);

const text = (n: number | null | undefined) => (n == null ? '' : String(n));

// Your saved answers in the form the setup screens edit.
export function savedDraft(p: Profile, weightKg: number | null, routine: Routine | null, today: string): Draft {
  const draft: Draft = {
    ...EMPTY_DRAFT,
    displayName: p.display_name ?? '',
    sex: p.sex as Sex | null,
    dateOfBirth: p.date_of_birth ?? '',
    heightCm: text(p.height_cm),
    goalType: p.goal_type as GoalType | null,
    unit: asUnit(p.weight_unit),
    weightKg: text(weightKg),
    targetWeightKg: text(p.target_weight_kg),
    targetDate: p.target_date && p.target_date > today ? p.target_date : '',
    activityLevel: p.activity_level as ActivityLevel | null,
    sessionMinutes: p.session_minutes ?? EMPTY_DRAFT.sessionMinutes,
    calories: text(p.calorie_target),
    proteinLowG: text(p.protein_target_low_g),
    proteinHighG: text(p.protein_target_high_g),
    waterMl: text(p.water_target_ml),
    weekStart: p.week_start ?? EMPTY_DRAFT.weekStart,
    restSeconds: p.default_rest_seconds ?? EMPTY_DRAFT.restSeconds,
    splitId: routine && routine.days.length > 0 ? 'current' : null,
    splitDays: (routine?.days ?? []).map((d) => ({
      key: d.id,
      name: d.name,
      weekday: d.weekday,
      focus: d.focus,
      cardioFinisher: d.cardioFinisher,
      exercises: d.exercises.map((e) => ({
        key: newKey(),
        name: e.name,
        phase: e.phase,
        sets: e.sets,
        repLow: e.repRangeLow,
        repHigh: e.repRangeHigh,
        restSeconds: e.restSeconds,
        perSide: e.perSide,
      })),
    })),
  };
  // Marks the saved targets as belonging to these answers, so your own numbers
  // stay unless an answer behind them changes.
  const inputs = targetInputs(draft, today);
  return { ...draft, targetsKey: inputs ? JSON.stringify(inputs) : '' };
}

// Undefined until everything is loaded.
export function useSavedDraft(): Draft | undefined {
  const profile = useProfile();
  const weight = useLatestWeight();
  const routine = useActiveRoutine();
  if (!profile.data || weight.isPending || routine.isPending) return undefined;
  return savedDraft(profile.data, weight.data?.weight_kg ?? null, routine.data ?? null, localDateKey(new Date()));
}

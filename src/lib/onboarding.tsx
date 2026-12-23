import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react';

import { useAuth } from './auth';
import type { SplitDay, SplitId } from './splits';
import type { ActivityLevel, GoalType, Sex, TargetInputs } from './targets';

// What the user has entered so far. Inputs are kept as strings (exactly what
// is in the fields) and parsed only when validating or saving.
export interface Draft {
  displayName: string;
  sex: Sex | null;
  dateOfBirth: string; // YYYY-MM-DD, '' until a valid date is entered
  heightCm: string;
  goalType: GoalType | null;
  weightKg: string;
  targetWeightKg: string;
  targetDate: string; // YYYY-MM-DD or ''
  activityLevel: ActivityLevel | null;
  sessionMinutes: number;
  calories: string;
  proteinLowG: string;
  proteinHighG: string;
  waterMl: string;
  // Which inputs the target numbers were calculated from. If the inputs change
  // the numbers are recalculated; if not, the user's edits are kept.
  targetsKey: string;
  splitId: SplitId | null;
  splitDays: SplitDay[]; // the chosen split with your changes
  weekStart: number; // 1 = Monday ... 7 = Sunday
  restSeconds: number;
}

export const EMPTY_DRAFT: Draft = {
  displayName: '',
  sex: null,
  dateOfBirth: '',
  heightCm: '',
  goalType: null,
  weightKg: '',
  targetWeightKg: '',
  targetDate: '',
  activityLevel: null,
  sessionMinutes: 90,
  calories: '',
  proteinLowG: '',
  proteinHighG: '',
  waterMl: '',
  targetsKey: '',
  splitId: null,
  splitDays: [],
  weekStart: 1,
  restSeconds: 90,
};

interface OnboardingContext {
  draft: Draft;
  saved: Draft | null; // what is saved now, when going through setup again
  update: (patch: Partial<Draft>) => void;
}

const Context = createContext<OnboardingContext | null>(null);

const storageKey = (userId: string | undefined) => `caraxes:onboarding-draft:${userId ?? 'anon'}`;

function load(key: string): Draft {
  try {
    const raw = localStorage.getItem(key);
    if (raw) return { ...EMPTY_DRAFT, ...JSON.parse(raw) };
  } catch {
    // Corrupt or unavailable storage just means starting fresh.
  }
  return EMPTY_DRAFT;
}

export function clearOnboardingDraft(userId: string | undefined) {
  try {
    localStorage.removeItem(storageKey(userId));
  } catch {
    // ignore
  }
}

// Keeps the draft across the steps, and across an app restart partway
// through (saved on every change). Going through setup again starts from
// `saved` instead and isn't kept, so an abandoned change can't come back later.
export function OnboardingProvider({ saved = null, children }: { saved?: Draft | null; children: ReactNode }) {
  const { session } = useAuth();
  const key = storageKey(session?.user.id);
  const [draft, setDraft] = useState<Draft>(() => saved ?? load(key));
  const [original] = useState(saved);
  const latest = useRef(draft);

  const update = useCallback(
    (patch: Partial<Draft>) => {
      const next = { ...latest.current, ...patch };
      latest.current = next;
      setDraft(next);
      if (original) return;
      try {
        localStorage.setItem(key, JSON.stringify(next));
      } catch {
        // Not being able to persist the draft is not worth interrupting for.
      }
    },
    [key, original]
  );

  return <Context.Provider value={{ draft, saved: original, update }}>{children}</Context.Provider>;
}

export function useOnboarding(): OnboardingContext {
  const value = useContext(Context);
  if (!value) throw new Error('useOnboarding must be used inside OnboardingProvider');
  return value;
}

// The answers the targets are worked out from, or null while any is missing.
export function targetInputs(draft: Draft, today: string): TargetInputs | null {
  const heightCm = parseNumber(draft.heightCm);
  const weightKg = parseNumber(draft.weightKg);
  if (!draft.sex || !draft.dateOfBirth || heightCm === null || weightKg === null) return null;
  if (!draft.goalType || !draft.activityLevel) return null;

  const withTarget = draft.goalType === 'fat_loss' || draft.goalType === 'bulk';
  return {
    sex: draft.sex,
    dateOfBirth: draft.dateOfBirth,
    heightCm,
    weightKg,
    goalType: draft.goalType,
    targetWeightKg: withTarget ? parseNumber(draft.targetWeightKg) : null,
    targetDate: withTarget && draft.targetDate ? draft.targetDate : null,
    activityLevel: draft.activityLevel,
    today,
  };
}

// ------------------------------------------------------------- validation
// Ranges match the database constraints in the profile migration.
export const LIMITS = {
  heightCm: [120, 230],
  weightKg: [30, 300],
  minAge: 16,
  maxAge: 90,
  sessionMinutes: [30, 180],
  calories: [800, 10000],
  restSeconds: [0, 600],
} as const;

export function parseNumber(raw: string): number | null {
  const n = parseFloat(raw.trim().replace(',', '.'));
  return Number.isFinite(n) ? n : null;
}

export function inRange(value: number | null, [min, max]: readonly [number, number]): value is number {
  return value !== null && value >= min && value <= max;
}

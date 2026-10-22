import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react';

import { useAuth } from './auth';
import type { ActivityLevel, GoalType, Sex } from './targets';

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
  weekStart: 1,
  restSeconds: 90,
};

interface OnboardingContext {
  draft: Draft;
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

// Keeps the draft across the five steps, and across an app restart partway
// through (saved on every change).
export function OnboardingProvider({ children }: { children: ReactNode }) {
  const { session } = useAuth();
  const key = storageKey(session?.user.id);
  const [draft, setDraft] = useState<Draft>(() => load(key));
  const latest = useRef(draft);

  const update = useCallback(
    (patch: Partial<Draft>) => {
      const next = { ...latest.current, ...patch };
      latest.current = next;
      setDraft(next);
      try {
        localStorage.setItem(key, JSON.stringify(next));
      } catch {
        // Not being able to persist the draft is not worth interrupting for.
      }
    },
    [key]
  );

  return <Context.Provider value={{ draft, update }}>{children}</Context.Provider>;
}

export function useOnboarding(): OnboardingContext {
  const value = useContext(Context);
  if (!value) throw new Error('useOnboarding must be used inside OnboardingProvider');
  return value;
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

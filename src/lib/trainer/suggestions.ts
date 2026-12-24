// What the trainer may change, and the checks every idea passes before you see
// it. The card you accept is written from the checked change, never from the
// AI's own words. Pure, tested in scripts/trainer.test.mjs.
import type { RoutineDayInfo, RoutineEntry, TrainerData } from './days';
import { snapKg, weightText, type Unit } from '../units';

interface Shape {
  sets: number;
  low: number;
  high: number;
}

export type Action =
  | { type: 'lift'; exerciseId: string; name: string; weight: number; reps: number }
  | { type: 'edit'; entryId: string; name: string; from: Shape; to: Shape }
  | { type: 'swap'; entryId: string; name: string; dayName: string; toId: string; toName: string }
  | { type: 'add'; dayId: string; dayName: string; exerciseId: string; name: string; to: Shape }
  | { type: 'remove'; entryId: string; name: string; dayName: string }
  | { type: 'target'; target: 'calories' | 'protein' | 'water'; from: number; to: number }
  | { type: 'supplement'; name: string; dose: string }
  | { type: 'idea' };

export interface Suggestion {
  id: string;
  action: Action;
  reason: string;
  status: 'open' | 'accepted' | 'dismissed';
}

export const MAX_SUGGESTIONS = 3;

// Only well-known basics. Doses are ours, not the AI's.
export const SUPPLEMENTS: Record<string, string> = {
  'Creatine monohydrate': '3 to 5 g a day',
  'Whey protein': '1 scoop',
  'Vitamin D3': 'As on the label',
  'Omega-3': 'As on the label',
  Magnesium: 'As on the label',
  Zinc: 'As on the label',
  Multivitamin: 'As on the label',
  Electrolytes: 'As on the label',
};

const TYPES = ['next_weight', 'edit_exercise', 'swap_exercise', 'add_exercise', 'remove_exercise', 'daily_target', 'supplement', 'idea'];

// The shape the AI has to answer in, as JSON Schema.
export const SUGGESTIONS_SCHEMA = {
  type: 'array',
  maxItems: MAX_SUGGESTIONS,
  items: {
    type: 'object',
    properties: {
      type: { type: 'string', enum: TYPES },
      reason: { type: 'string', description: 'One or two short sentences to the user on why, using their numbers. For an idea, the idea itself.' },
      exercise: { type: 'string', description: 'Routine reference such as E4. For next_weight, edit_exercise, swap_exercise, remove_exercise.' },
      day: { type: 'string', description: 'Routine day reference such as D2. For add_exercise.' },
      newExercise: { type: 'string', description: 'Common full name such as "Incline Dumbbell Press". For swap_exercise and add_exercise.' },
      weightKg: { type: 'number', description: 'For next_weight.' },
      reps: { type: 'integer', description: 'For next_weight.' },
      sets: { type: 'integer', description: 'For edit_exercise and add_exercise.' },
      repLow: { type: 'integer', description: 'For edit_exercise and add_exercise.' },
      repHigh: { type: 'integer', description: 'For edit_exercise and add_exercise.' },
      target: { type: 'string', enum: ['calories', 'protein', 'water'], description: 'For daily_target.' },
      value: { type: 'number', description: 'New daily target: kcal, grams or millilitres. For daily_target.' },
      supplement: { type: 'string', enum: Object.keys(SUPPLEMENTS), description: 'For supplement.' },
    },
    required: ['type', 'reason'],
  },
} as const;

// ------------------------------------------------------------- references
// The AI points at your routine by short codes, so it can't misname a thing.
export function references(routine: RoutineDayInfo[]) {
  const days = new Map<string, RoutineDayInfo>();
  const entries = new Map<string, { entry: RoutineEntry; day: RoutineDayInfo }>();
  for (const day of routine) {
    days.set(`D${days.size + 1}`, day);
    for (const entry of day.entries) entries.set(`E${entries.size + 1}`, { entry, day });
  }
  return { days, entries };
}

// ---------------------------------------------------------- exercise names
export interface CatalogName {
  id: string;
  name: string;
}

const SAME: Record<string, string> = { db: 'dumbbell', bb: 'barbell', pulldown: 'pulldown', pushdown: 'pushdown' };
const SKIP = new Set(['the', 'a', 'with', 'and', 'on', 'of', 'to', 'grip', 'medium']);
const words = (name: string) =>
  new Set(
    name
      .toLowerCase()
      .replace(/pull[- ]down/g, 'pulldown')
      .replace(/push[- ]down/g, 'pushdown')
      .replace(/push[- ]?up/g, 'pushup')
      .replace(/pull[- ]?up/g, 'pullup')
      .split(/[^a-z0-9]+/)
      .map((w) => SAME[w] ?? w)
      .map((w) => (w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w))
      .filter((w) => w && !SKIP.has(w))
  );

// The exercise in the app a name most likely means, or null if none is close.
export function matchExercise(name: string, catalog: CatalogName[]): CatalogName | null {
  const wanted = words(name);
  if (wanted.size === 0) return null;
  const exact = catalog.find((e) => e.name.toLowerCase() === name.trim().toLowerCase());
  if (exact) return exact;
  let best: CatalogName | null = null;
  let bestScore = 0;
  for (const e of catalog) {
    const have = words(e.name);
    let shared = 0;
    for (const w of wanted) if (have.has(w)) shared += 1;
    const score = (2 * shared) / (wanted.size + have.size);
    if (score > bestScore) {
      best = e;
      bestScore = score;
    }
  }
  return bestScore >= 0.75 ? best : null;
}

// ------------------------------------------------------------------ checks
const int = (v: unknown, low: number, high: number): number | null => {
  const n = typeof v === 'number' ? Math.round(v) : NaN;
  return n >= low && n <= high ? n : null;
};

function shape(raw: any, fallback?: Shape): Shape | null {
  const sets = int(raw.sets ?? fallback?.sets, 1, 8);
  const low = int(raw.repLow ?? fallback?.low, 1, 30);
  const high = int(raw.repHigh ?? fallback?.high, 1, 30);
  return sets && low && high && low <= high ? { sets, low, high } : null;
}

export const LIMITS = {
  calories: { low: 1500, high: 4500, step: 10 },
  protein: { low: 50, high: 260, step: 5 },
  water: { low: 1500, high: 5000, step: 250 },
} as const;

export function checkAction(raw: any, data: TrainerData, catalog: CatalogName[]): Action | null {
  const { days, entries } = references(data.routine);
  const at = entries.get(String(raw.exercise ?? '').trim().toUpperCase());

  switch (raw.type) {
    case 'idea':
      return { type: 'idea' };

    case 'next_weight': {
      if (!at) return null;
      const { exerciseId, name } = at.entry;
      const sets = data.sets.filter((s) => s.exerciseId === exerciseId);
      const lastSession = sets.at(-1)?.sessionId;
      const heaviest = Math.max(0, ...sets.filter((s) => s.sessionId === lastSession).map((s) => s.weight));
      const reps = int(raw.reps, 1, 30);
      const weight = typeof raw.weightKg === 'number' ? snapKg(raw.weightKg, data.profile.unit ?? 'kg', 0.5) : 0;
      // Never a leap from what you last lifted.
      if (!reps || weight <= 0 || heaviest <= 0 || weight > Math.max(heaviest * 1.1, heaviest + 2.5)) return null;
      return { type: 'lift', exerciseId, name, weight, reps };
    }

    case 'edit_exercise': {
      if (!at) return null;
      const from = { sets: at.entry.sets, low: at.entry.repLow, high: at.entry.repHigh };
      const to = shape(raw, from);
      if (!to || (to.sets === from.sets && to.low === from.low && to.high === from.high)) return null;
      if (Math.abs(to.sets - from.sets) > 2) return null;
      return { type: 'edit', entryId: at.entry.id, name: at.entry.name, from, to };
    }

    case 'swap_exercise': {
      const to = matchExercise(String(raw.newExercise ?? ''), catalog);
      if (!at || !to || at.day.entries.some((e) => e.exerciseId === to.id)) return null;
      return { type: 'swap', entryId: at.entry.id, name: at.entry.name, dayName: at.day.name, toId: to.id, toName: to.name };
    }

    case 'add_exercise': {
      const day = days.get(String(raw.day ?? '').trim().toUpperCase());
      const exercise = matchExercise(String(raw.newExercise ?? ''), catalog);
      const to = shape(raw, { sets: 3, low: 8, high: 12 });
      if (!day || !exercise || !to || day.entries.some((e) => e.exerciseId === exercise.id)) return null;
      return { type: 'add', dayId: day.id, dayName: day.name, exerciseId: exercise.id, name: exercise.name, to };
    }

    case 'remove_exercise':
      if (!at || at.day.entries.length < 2) return null;
      return { type: 'remove', entryId: at.entry.id, name: at.entry.name, dayName: at.day.name };

    case 'daily_target': {
      const target = raw.target as keyof typeof LIMITS;
      const limit = LIMITS[target];
      if (!limit || typeof raw.value !== 'number') return null;
      const from = { calories: data.profile.kcal, protein: data.profile.proteinLowG, water: data.profile.waterMl }[target];
      const to = Math.round(raw.value / limit.step) * limit.step;
      if (!from || to === from || to < limit.low || to > limit.high || Math.abs(to / from - 1) > 0.2) return null;
      return { type: 'target', target, from, to };
    }

    case 'supplement': {
      const name = Object.keys(SUPPLEMENTS).find((s) => s === raw.supplement);
      if (!name) return null;
      const key = name.toLowerCase().split(' ')[0].slice(0, 7);
      const vitaminD = /vitamin d|\bd3\b/i;
      const has = data.supplements.some((s) =>
        name === 'Vitamin D3' ? vitaminD.test(s.name) : s.name.toLowerCase().includes(key)
      );
      return has ? null : { type: 'supplement', name, dose: SUPPLEMENTS[name] };
    }
  }
  return null;
}

export function checkSuggestions(raw: unknown, data: TrainerData, catalog: CatalogName[], newId: () => string): Suggestion[] {
  if (!Array.isArray(raw)) return [];
  const out: Suggestion[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    const reason = typeof item?.reason === 'string' ? item.reason.trim() : '';
    const action = item && reason ? checkAction(item, data, catalog) : null;
    if (!action) continue;
    const key = action.type === 'idea' ? reason : describe(action).title + action.type;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ id: newId(), action, reason, status: 'open' });
  }
  return out.slice(0, MAX_SUGGESTIONS);
}

// ------------------------------------------------------------------- words
const reps = (s: Shape) => (s.low === s.high ? `${s.low}` : `${s.low}-${s.high}`);
const shapeText = (s: Shape) => `${s.sets} ${s.sets === 1 ? 'set' : 'sets'} of ${reps(s)}`;
const amount = (target: 'calories' | 'protein' | 'water', value: number) =>
  target === 'calories'
    ? `${value.toLocaleString('en-US')} kcal`
    : target === 'protein'
      ? `${value} g`
      : `${Number((value / 1000).toFixed(2))} L`;

export function describe(action: Action, unit: Unit = 'kg'): { title: string; detail: string } {
  switch (action.type) {
    case 'lift':
      return { title: `${action.name}, next time`, detail: `${weightText(action.weight, unit)} for ${action.reps} reps` };
    case 'edit':
      return { title: action.name, detail: `${shapeText(action.to)}, instead of ${shapeText(action.from)}` };
    case 'swap':
      return { title: action.toName, detail: `Replaces ${action.name} on ${action.dayName}` };
    case 'add':
      return { title: `Add ${action.name}`, detail: `${shapeText(action.to)} on ${action.dayName}` };
    case 'remove':
      return { title: `Take out ${action.name}`, detail: `From ${action.dayName}` };
    case 'target':
      return {
        title: { calories: 'Daily calories', protein: 'Daily protein', water: 'Daily water' }[action.target],
        detail: `${amount(action.target, action.to)}, instead of ${amount(action.target, action.from)}`,
      };
    case 'supplement':
      return { title: `Add ${action.name}`, detail: action.dose };
    case 'idea':
      return { title: 'Idea', detail: '' };
  }
}

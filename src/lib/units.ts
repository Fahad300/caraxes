// Weights are stored in kilograms, always. What you see and type follows your
// setting. Four decimals of a kilogram are kept, so 225 lb comes back as 225
// lb and not 224.9. Pure, tested in scripts/units.test.mjs.
export type Unit = 'kg' | 'lb';

export const asUnit = (value: unknown): Unit => (value === 'lb' ? 'lb' : 'kg');

const LB_PER_KG = 2.2046226218;
const round = (n: number, decimals: number) => Math.round(n * 10 ** decimals) / 10 ** decimals;

// To the nearest tenth of a pound; kilograms as they were typed.
export const fromKg = (kg: number, unit: Unit) => (unit === 'lb' ? round(kg * LB_PER_KG, 1) : round(kg, 2));
export const toUnit = (kg: number, unit: Unit) => (unit === 'lb' ? kg * LB_PER_KG : kg);
export const toKg = (value: number, unit: Unit) => round(unit === 'lb' ? value / LB_PER_KG : value, 4);

// "62.5 kg", "225 lb".
export const weightText = (kg: number, unit: Unit) => `${fromKg(kg, unit)} ${unit}`;
// With one decimal always, for body weight: "84.0 kg".
export const bodyWeight = (kg: number, unit: Unit) => toUnit(kg, unit).toFixed(1);
// Whole numbers with separators, for totals: "10,250 kg".
export const loadText = (kg: number, unit: Unit) =>
  `${Math.round(toUnit(kg, unit)).toLocaleString('en-US')} ${unit}`;

export const spokenUnit = (unit: Unit) => (unit === 'lb' ? 'pounds' : 'kilograms');

// ------------------------------------------------------- steps for one lift
export const STEPS: Record<Unit, number[]> = { kg: [0.5, 1, 1.25, 2, 2.5, 5, 10], lb: [1, 2.5, 5, 10, 20] };

const LIGHT_KG = 20;
const HAND_HELD = /dumbbell|kettlebells|cable|bands|other/;

// The plus and minus step, in your unit. 2.5 kg is nothing on a leg press and a
// quarter more on a 10 kg raise, so light and hand-held lifts move in small ones.
export function stepFor(unit: Unit, kg: number, equipment: string | null, chosenKg: number | null | undefined): number {
  if (chosenKg) {
    const own = fromKg(chosenKg, unit);
    return STEPS[unit].reduce((best, s) => (Math.abs(s - own) < Math.abs(best - own) ? s : best));
  }
  const light = kg < LIGHT_KG && (kg > 0 || HAND_HELD.test(equipment ?? ''));
  return unit === 'lb' ? (light ? 2.5 : 5) : light ? 1 : 2.5;
}

export const nextStep = (unit: Unit, step: number) => STEPS[unit][(STEPS[unit].indexOf(step) + 1) % STEPS[unit].length];

const onStep = (value: number, step: number) => round(Math.round(value / step) * step, 2);

// ------------------------------------------------------------ what to lift
export interface PastSet {
  weight: number | null; // kg
  reps: number | null;
}
export type Advice = { kind: 'heavier' | 'easier'; weight: number; days?: number };

const LONG_BREAK = 14;
const VERY_LONG_BREAK = 42;

// Heavier when every planned set reached the top of its range last time,
// lighter after two weeks or more away. The weight is in your unit.
export function adviceFor(
  last: { sets: PastSet[]; daysAgo: number } | null,
  plan: { sets: number; repHigh: number },
  unit: Unit,
  step: number
): Advice | null {
  const heaviest = Math.max(0, ...(last?.sets ?? []).map((s) => s.weight ?? 0));
  if (!last || heaviest <= 0) return null;
  const was = fromKg(heaviest, unit);
  if (last.daysAgo >= LONG_BREAK) {
    const weight = onStep(was * (last.daysAgo >= VERY_LONG_BREAK ? 0.8 : 0.9), step);
    return weight > 0 && weight < was ? { kind: 'easier', weight, days: last.daysAgo } : null;
  }
  const full = last.sets.length >= plan.sets && last.sets.every((s) => (s.reps ?? 0) >= plan.repHigh);
  if (!full) return null;
  // Lifted in kilograms and shown in pounds, a weight isn't round. Plates are.
  const plates = unit === 'lb' ? onStep(was + step, 2.5) : 0;
  return { kind: 'heavier', weight: plates > was ? plates : round(was + step, 2) };
}

// Half the working weight, to start warming up with.
export const warmUpWeight = (weight: number, step: number) => onStep(weight / 2, step);

const UNSEEN_KG = 250;
const MANY_REPS = 50;

// Why a set looks like a typing mistake, or null. A wrong number would become a
// record that can't be beaten.
export function doubtAbout(set: { kg: number; reps: number }, bestKg: number, unit: Unit): string | null {
  if (bestKg > 0 && set.kg > bestKg * 1.5 && set.kg - bestKg > 10) {
    return `${weightText(set.kg, unit)} is far above your best of ${weightText(bestKg, unit)}. Is that right?`;
  }
  if (bestKg <= 0 && set.kg > UNSEEN_KG) return `${weightText(set.kg, unit)} is a lot for a first time. Is that right?`;
  if (set.reps > MANY_REPS) return `${set.reps} reps is a lot. Is that right?`;
  return null;
}

// ------------------------------------------------------------- body weight
export const WEIGHT_KG = [30, 300] as const;

// "between 30 and 300 kg", for messages about a weight that can't be right.
export const rangeText = ([low, high]: readonly [number, number], unit: Unit) =>
  `between ${Math.ceil(fromKg(low, unit))} and ${Math.floor(fromKg(high, unit))} ${unit}`;

// Body weight as typed: a tenth of your unit, kept without rounding it twice.
export const bodyKg = (value: number, unit: Unit) => toKg(round(value, 1), unit);

// A weight The Flame worked out from what you said, back on a round number of
// your own unit: 102.06 kg was 225 lb.
export function snapKg(kg: number, unit: Unit, stepKg: number): number {
  if (unit === 'kg') return round(Math.round(kg / stepKg) * stepKg, 2);
  const step = stepKg < 0.25 ? 0.1 : 0.5;
  return toKg(round(Math.round(toUnit(kg, unit) / step) * step, 1), unit);
}

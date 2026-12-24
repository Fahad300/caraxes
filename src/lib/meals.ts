// Breakfast, lunch, snacks and dinner: which one a food or a planned activity
// belongs to, and what a meal adds up to. Pure functions, tested in
// scripts/meals.test.mjs.
import { minuteOfDay } from './time';

export const MEAL_SLOTS = ['breakfast', 'lunch', 'snacks', 'dinner'] as const;
export type MealSlot = (typeof MEAL_SLOTS)[number];

export const SLOT_LABEL: Record<MealSlot, string> = {
  breakfast: 'Breakfast',
  lunch: 'Lunch',
  snacks: 'Snacks',
  dinner: 'Dinner',
};

// "a breakfast", "your breakfasts".
export const SLOT_ONE: Record<MealSlot, string> = { breakfast: 'breakfast', lunch: 'lunch', snacks: 'snack', dinner: 'dinner' };
export const SLOT_MANY: Record<MealSlot, string> = { breakfast: 'breakfasts', lunch: 'lunches', snacks: 'snacks', dinner: 'dinners' };

export interface FoodLog {
  id: string;
  label: string;
  logged_at: string;
  meal_slot: MealSlot | null; // null on everything logged before meals had names
  quantity_g: number | null;
  protein_g: number;
  carbs_g: number | null;
  fat_g: number | null;
  kcal: number | null;
  food_id: string | null;
}

export const asSlot = (value: unknown): MealSlot | null => MEAL_SLOTS.find((s) => s === value) ?? null;

// Rows written by older versions of the app lack the newer columns.
export function cleanLog(
  row: Omit<FoodLog, 'meal_slot' | 'carbs_g' | 'fat_g'> & {
    meal_slot?: string | null;
    carbs_g?: number | null;
    fat_g?: number | null;
  }
): FoodLog {
  return {
    ...row,
    meal_slot: asSlot(row.meal_slot),
    quantity_g: row.quantity_g ?? null,
    carbs_g: row.carbs_g ?? null,
    fat_g: row.fat_g ?? null,
    kcal: row.kcal ?? null,
    food_id: row.food_id ?? null,
  };
}

const slotFromName = (name: string): MealSlot | null =>
  /breakfast|nashta/i.test(name)
    ? 'breakfast'
    : /lunch/i.test(name)
      ? 'lunch'
      : /dinner|supper/i.test(name)
        ? 'dinner'
        : /snack|shake/i.test(name)
          ? 'snacks'
          : null;

const NIGHT_ENDS = 4 * 60;

// The meal a time of day most likely is.
export function slotAt(minute: number): MealSlot {
  if (minute < NIGHT_ENDS) return 'dinner';
  if (minute < 13 * 60) return 'breakfast';
  if (minute < 17 * 60 + 30) return 'lunch';
  if (minute < 20 * 60) return 'snacks';
  return 'dinner';
}

const loggedMinute = (log: Pick<FoodLog, 'logged_at'>) => minuteOfDay(new Date(log.logged_at));

export const slotOfLog = (log: Pick<FoodLog, 'meal_slot' | 'label' | 'logged_at'>): MealSlot =>
  asSlot(log.meal_slot) ?? slotFromName(log.label) ?? slotAt(loggedMinute(log));

// By its usual time, so moving lunch to the evening for a day keeps it lunch.
export const slotOfItem = (item: { title: string; minute: number }): MealSlot =>
  slotFromName(item.title) ?? slotAt(item.minute);

export interface Totals {
  count: number;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  // Some food was saved without calories, carbs or fat, so those are too low.
  partial: boolean;
}

type Amounts = Pick<FoodLog, 'kcal' | 'protein_g' | 'carbs_g' | 'fat_g'>;

export function totalsOf(logs: Amounts[]): Totals {
  const sum = (pick: (l: Amounts) => number | null) => logs.reduce((total, l) => total + (pick(l) ?? 0), 0);
  return {
    count: logs.length,
    kcal: Math.round(sum((l) => l.kcal)),
    protein: Math.round(sum((l) => l.protein_g)),
    carbs: Math.round(sum((l) => l.carbs_g)),
    fat: Math.round(sum((l) => l.fat_g)),
    partial: logs.some((l) => l.kcal === null || l.carbs_g === null || l.fat_g === null),
  };
}

export const foodCount = (n: number) => `${n} ${n === 1 ? 'food' : 'foods'}`;

// Shares out a day's food over its planned meals. With two meals of one kind
// (a morning and an evening snack), food goes to the one nearest in time.
export function foodByItem<T extends FoodLog>(
  meals: { id: string; slot: MealSlot; minute: number }[],
  logs: T[]
): Map<string, T[]> {
  const shared = new Map<string, T[]>();
  for (const log of logs) {
    const slot = slotOfLog(log);
    const at = loggedMinute(log);
    const nearest = meals
      .filter((m) => m.slot === slot)
      .reduce<(typeof meals)[number] | null>(
        (best, m) => (best && Math.abs(best.minute - at) <= Math.abs(m.minute - at) ? best : m),
        null
      );
    if (nearest) shared.set(nearest.id, [...(shared.get(nearest.id) ?? []), log]);
  }
  return shared;
}

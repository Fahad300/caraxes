// What you can tell The Flame to do, and the checks each change passes before
// you see it. The card you confirm is written from the checked change, never
// from the AI's own words. Pure, tested in scripts/commands.test.mjs.
import { shortName, type BedtimeItem, type BedtimeLog } from '../bedtime';
import { daysBetween, inlineDate } from '../dates';
import { nutrients, searchFoods, type Food } from '../foodSearch';
import { SLOT_LABEL, asSlot, slotAt, type FoodLog, type MealSlot } from '../meals';
import { PLAN_KINDS, type PlanChange, type PlanItem, type PlanKind } from '../plan';
import { daysAgo } from '../stats';
import { DAY_MINUTES, formatTime } from '../time';
import { bodyKg, fromKg, snapKg, weightText, type Unit } from '../units';
import { weekdayOf, type TrainerData } from './days';
import { LIMITS, checkAction, describe, references, type Action, type CatalogName } from './suggestions';

type LoggedFood = Pick<FoodLog, 'label' | 'quantity_g' | 'kcal' | 'protein_g' | 'carbs_g' | 'fat_g' | 'food_id'>;

// The app as it is right now, with the ids the changes need.
export interface AppState {
  today: string;
  evening: string; // still yesterday in the first hours after midnight
  nowMinute: number;
  foods: Food[]; // yours and the built-in list
  savedMeals: { id: string; name: string; slot: MealSlot; foods: LoggedFood[] }[];
  // The last few days, newest day first.
  foodLogs: (FoodLog & { day: string; slot: MealSlot })[];
  water: { id: string; day: string; ml: number }[];
  weights: { id: string; day: string; kg: number }[];
  sleep: { id: string; day: string; bed: number; wake: number }[];
  supplements: { id: string; name: string; dose: string | null; timing: string | null; after: MealSlot | null }[];
  taken: { id: string; day: string }[];
  bedtime: BedtimeItem[];
  bedtimeLogs: BedtimeLog[];
  plan: PlanItem[];
  planChanges: PlanChange[];
  workout: { id: string; routineDayId: string | null; ended: boolean }[]; // today's, newest first
  sets: { id: string; exerciseId: string | null; name: string; weight: number; reps: number }[]; // today's
  review: { remind: boolean; minute: number | null };
  targetWeightKg: number | null;
  unit?: Unit; // what you read and type weights in; everything here is in kg
}

export type Change =
  | { type: 'food'; day: string; slot: MealSlot; amount: string; estimate: boolean; foods: LoggedFood[]; name: string }
  | { type: 'foodEdit'; id: string; day: string; name: string; slot: MealSlot; fromSlot: MealSlot; grams: number | null; fromGrams: number | null }
  | { type: 'foodRemove'; id: string; day: string; name: string; slot: MealSlot }
  | { type: 'water'; day: string; ml: number }
  | { type: 'waterRemove'; id: string; day: string; ml: number }
  | { type: 'weight'; day: string; kg: number; from: number | null }
  | { type: 'weightRemove'; id: string; day: string; kg: number }
  | { type: 'sleep'; day: string; bed: number; wake: number; replaces: boolean }
  | { type: 'sleepRemove'; id: string; day: string }
  | { type: 'tick'; id: string; name: string; day: string; taken: boolean }
  | { type: 'supplementAdd'; name: string; dose: string | null; timing: string | null }
  | { type: 'supplementEdit'; id: string; name: string; to: { name: string; dose: string | null; timing: string | null } }
  | { type: 'supplementRemove'; id: string; name: string }
  | { type: 'afterMeal'; id: string; name: string; meal: MealSlot | null }
  | { type: 'bedtimeTick'; id: string; name: string; day: string; done: boolean }
  | { type: 'bedtimeAdd'; name: string; weekdays: number[] | null; supplementId: string | null }
  | { type: 'bedtimeEdit'; id: string; from: { name: string; weekdays: number[] | null }; to: { name: string; weekdays: number[] | null } }
  | { type: 'bedtimeRemove'; id: string; name: string }
  | { type: 'planAdd'; item: Omit<PlanItem, 'id'> }
  | { type: 'planEdit'; from: PlanItem; to: PlanItem }
  | { type: 'planRemove'; id: string; name: string }
  | { type: 'planDay'; id: string; name: string; day: string; status?: PlanChange['status']; minute?: number }
  | { type: 'review'; remind: boolean; minute: number | null }
  | { type: 'sets'; dayId: string; dayName: string; exerciseId: string; name: string; weight: number; reps: number; count: number }
  | { type: 'setRemove'; id: string; name: string; weight: number; reps: number }
  | { type: 'finish'; id: string }
  | { type: 'start'; dayId: string; dayName: string }
  | { type: 'moveWorkout'; dayId: string; dayName: string; from: number | null; weekday: number; other: { id: string; name: string } | null }
  | { type: 'goalWeight'; from: number | null; kg: number }
  | { type: 'routine'; action: Action };

// Everything one message asked for, confirmed or turned down as a whole.
export interface ChangeSet {
  id: string;
  kind: 'changes';
  changes: Change[];
  problems: string[]; // what was asked but can't be done, in words
  status: 'open' | 'accepted' | 'dismissed';
}

export const MAX_CHANGES = 20;
const DAYS_BACK = 7;
export const DAYS_SHOWN = 3;

// ---------------------------------------------------------- what the AI reads
const ROUTINE_TYPES = ['next_weight', 'edit_exercise', 'swap_exercise', 'add_exercise', 'remove_exercise'];
const TYPES = [
  'log_food', 'log_saved_meal', 'edit_food', 'remove_food',
  'add_water', 'remove_water', 'log_weight', 'remove_weight', 'log_sleep', 'remove_sleep',
  'tick_supplement', 'untick_supplement', 'add_supplement', 'edit_supplement', 'remove_supplement', 'supplement_after_meal',
  'tick_bedtime', 'untick_bedtime', 'add_bedtime', 'edit_bedtime', 'remove_bedtime',
  'add_activity', 'edit_activity', 'remove_activity', 'change_activity_once', 'daily_review_reminder',
  'log_set', 'remove_set', 'start_workout', 'finish_workout', 'move_workout_day', 'set_target',
  ...ROUTINE_TYPES,
];

const string = (description?: string) => (description ? { type: 'string', description } : { type: 'string' });
const number = { type: 'number' };
const integer = { type: 'integer' };

export const CHANGES_SCHEMA = {
  type: 'array',
  description: 'What the user asked you to do in the app. Empty if they asked for nothing to be done.',
  items: {
    type: 'object',
    properties: {
      type: { type: 'string', enum: TYPES },
      ref: string('Reference from the lists, such as F2, W1, S3, B2, P4 or X1.'),
      name: string(),
      date: string('YYYY-MM-DD. Leave out for today.'),
      meal: string('breakfast, lunch, snacks or dinner; for supplement_after_meal also none'),
      servings: number,
      grams: number,
      kcal: number,
      proteinG: number,
      carbsG: number,
      fatG: number,
      ml: number,
      kg: number,
      time: string('24-hour HH:MM'),
      bed: string('24-hour HH:MM'),
      wake: string('24-hour HH:MM'),
      kind: string(),
      weekdays: { type: 'array', items: integer, description: '1 = Monday to 7 = Sunday' },
      remind: { type: 'boolean' },
      status: string('done, skipped or open'),
      dose: string(),
      timing: string(),
      target: string('calories, protein, water or weight'),
      value: number,
      exercise: string('Reference such as E4.'),
      day: string('Routine day reference such as D2.'),
      newExercise: string(),
      weightKg: number,
      reps: integer,
      sets: integer,
      repLow: integer,
      repHigh: integer,
    },
    required: ['type'],
  },
} as const;

export const COMMAND_RULES = `Doing things in the app:
- The user can also tell you to do things. Put each one in "changes". "suggestions" are only for your own ideas, so never put the same thing in both, and when they just want something done, leave suggestions empty.
- The app shows your changes on a card, and nothing is saved until they tap Confirm or answer with just yes. You can't confirm it for them: if they agree in other words, ask them to tap Confirm or say yes. So never say it is done, logged or saved. Say in one short sentence what is ready to confirm, without repeating every number.
- Only do what they asked. A question such as "should I eat eggs?" asks for nothing to be done.
- They often dictate or speak, so expect misheard or missing words, and Urdu or Hindi words for food. Pick the likeliest meaning; they see it before confirming. Only ask back, with no changes, when you can't guess, such as a weigh-in without a number.
- A new card replaces one they haven't confirmed yet. When they correct it, send the whole set again with the correction.
- Notes in [square brackets] on your earlier messages come from the app and say what happened to a card. Never write such notes yourself.
- Use references exactly as listed, and never in text the user reads.

The changes, and the fields each one takes:
- log_food: name, servings or grams, meal, date. Use the exact name from FOOD LIST when it holds what they ate, with one change per food; the app then fills in the numbers. "Two eggs" is servings 2. Without an amount, use 1 serving. For a food that isn't on the list, give a plain name, grams, and your best kcal, proteinG, carbsG and fatG for that whole amount.
- log_saved_meal: name from SAVED MEALS, meal, date.
- edit_food: ref F, with grams or servings, or a new meal. remove_food: ref F.
- add_water: ml (a glass is 250), date. remove_water: ref W.
- log_weight: kg, date; replaces that day's weight. remove_weight: date.
- log_sleep: bed, wake, and date, the day they woke up; replaces that night. remove_sleep: date.
- tick_supplement and untick_supplement: ref S, date. For "all", one change for each.
- add_supplement: name, dose, timing. edit_supplement: ref S with what changes. remove_supplement: ref S, takes it off the list for good.
- supplement_after_meal: ref S and meal, for a reminder after that meal; meal none turns it off.
- tick_bedtime and untick_bedtime: ref B, for tonight's Before bed list. add_bedtime: name, weekdays (leave out for every day). edit_bedtime: ref B with a new name or the weekdays that stay. remove_bedtime: ref B, gone for good.
- add_activity: name, kind (${PLAN_KINDS.filter((k) => k !== 'bedtime').join(', ')}), time, weekdays (leave out for every day), remind. For anything to do at a time of day.
- edit_activity: ref P with what changes for good: name, time, weekdays, remind. To take something off one weekday, send the weekdays that stay. remind false turns its reminder off.
- remove_activity: ref P, gone for good.
- change_activity_once: ref P, date, and status (done, skipped, or open to undo) or a time for that day only. "Move dinner to 10 tonight" and "skip the gym tomorrow" are this. If they ate something, log the food instead of marking the meal done.
- daily_review_reminder: remind and time, for the evening reminder to check the day.
- log_set: exercise E, weightKg (0 for bodyweight), reps, and sets when several were the same. Today only. remove_set: ref X.
- start_workout: day D, or leave it out for today's; opens the workout. finish_workout.
- move_workout_day: day D and weekdays with the one new weekday.
- set_target: target and value (kcal, grams, millilitres, or kg for weight).
- edit_exercise, swap_exercise, add_exercise, remove_exercise, next_weight: as in suggestions, when they ask for it themselves.
- Dates can go back ${DAYS_BACK} days. "Turn off all reminders" is one edit_activity for every activity that reminds, plus daily_review_reminder.
- You can't change alarms in the iPhone's Clock app, make a new food or saved meal, erase the app's data, or change their personal details. Say so, and name the screen that does it if there is one: Meals for foods, Profile for details.`;

const clock = (minute: number) => `${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`;
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const WEEKDAYS_LONG = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const daysText = (days: number[] | null) => (days ? days.map((d) => WEEKDAYS[d - 1]).join(', ') : 'every day');
const byRef = <T>(letter: string, items: T[]) => items.map((item, i): [string, T] => [`${letter}${i + 1}`, item]);

// The lists the changes point into. Names you typed go in as they are.
export function stateText(state: AppState): string {
  const lines: string[] = [`THE APP NOW (today is ${WEEKDAYS_LONG[weekdayOf(state.today) - 1]} ${state.today}, ${clock(state.nowMinute)})`];
  const section = (title: string, rows: string[]) => lines.push(title, ...(rows.length ? rows.map((r) => `  ${r}`) : ['  none']));

  section(
    `Food logged, last ${DAYS_SHOWN} days`,
    byRef('F', state.foodLogs).map(
      ([ref, f]) => `${ref} ${f.day} ${f.slot}: ${f.label}${f.quantity_g === null ? '' : `, ${Math.round(f.quantity_g)} g`}`
    )
  );
  section(`Water logged, last ${DAYS_SHOWN} days`, byRef('W', state.water).map(([ref, w]) => `${ref} ${w.day} ${w.ml} ml`));
  section(
    'Supplements',
    byRef('S', state.supplements).map(
      ([ref, s]) =>
        `${ref} ${s.name}${s.dose ? `, ${s.dose}` : ''}${s.timing ? `, ${s.timing}` : ''}${s.after ? `, reminder after ${s.after}` : ''}${isTaken(state, s.id, state.today) ? ' (taken today)' : ''}`
    )
  );
  section(
    'Before bed list',
    byRef('B', state.bedtime).map(
      ([ref, b]) => `${ref} ${b.title} (${daysText(b.weekdays)})${bedtimeDone(state, b, state.evening) ? ' (done tonight)' : ''}`
    )
  );
  section(
    'Activities in the daily routine',
    byRef('P', state.plan).map(([ref, p]) => {
      const once = state.planChanges.find((c) => c.item_id === p.id && c.day === state.today);
      const today = [once?.minute != null ? `at ${clock(once.minute)}` : '', once?.status ?? ''].filter(Boolean).join(', ');
      return `${ref} ${clock(p.minute)} ${p.title} (${p.kind}, ${p.kind === 'workout' && !p.weekdays ? 'training days' : daysText(p.weekdays)}, reminder ${p.remind ? 'on' : 'off'}${today ? `; today ${today}` : ''})`;
    })
  );
  lines.push(`Evening review reminder: ${state.review.remind ? 'on' : 'off'}${state.review.minute === null ? ', half an hour before bed' : ` at ${clock(state.review.minute)}`}`);
  section('Sets logged today', byRef('X', state.sets).map(([ref, s]) => `${ref} ${s.name}, ${s.weight} kg x${s.reps}`));
  section('SAVED MEALS', state.savedMeals.map((m) => `${m.name} (${m.slot}): ${m.foods.map((f) => f.label).join(', ')}`));
  section('FOOD LIST (name = one serving)', state.foods.map((f) => `${f.name}${f.serving_label && f.serving_g ? ` = ${f.serving_label}, ${f.serving_g} g` : ''}`));
  return lines.join('\n');
}

// ------------------------------------------------------------------ checks
class Problem extends Error {}
const no = (why: string): never => {
  throw new Problem(why);
};

const text = (v: unknown, longest = 60) => (typeof v === 'string' ? v.trim().replace(/\s+/g, ' ').slice(0, longest) : '');
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const between = (n: number | null, low: number, high: number): n is number => n !== null && n >= low && n <= high;

function minuteOf(v: unknown): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(text(v));
  if (!m) return null;
  const minute = Number(m[1]) * 60 + Number(m[2]);
  return Number(m[2]) < 60 && minute < DAY_MINUTES ? minute : null;
}

function weekdaysOf(v: unknown): number[] | null | undefined {
  if (!Array.isArray(v)) return undefined;
  const days = [...new Set(v.filter((d) => Number.isInteger(d) && d >= 1 && d <= 7))].sort((a, b) => a - b);
  return days.length === 7 ? null : days;
}

// A real calendar day in reach, or today when none was named.
function dayOf(raw: any, today: string, ahead = 0): string {
  if (raw.date == null || raw.date === '') return today;
  const day = text(raw.date);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || daysAgo(day, 0) !== day) return no('I couldn’t tell which day you meant.');
  const back = daysBetween(day, today);
  if (back > DAYS_BACK) return no(`I can only change the last ${DAYS_BACK} days.`);
  if (back < -ahead) return no('That day hasn’t come yet.');
  return day;
}

function find<T>(letter: string, items: T[], ref: unknown, what: string): T {
  const wanted = text(ref).toUpperCase();
  return byRef(letter, items).find(([r]) => r === wanted)?.[1] ?? no(`I couldn’t find the ${what} you meant.`);
}

const isTaken = (state: AppState, id: string, day: string) => state.taken.some((t) => t.id === id && t.day === day);

// The supplement behind a bedtime item, if it is still on the list.
const linked = (state: AppState, item: BedtimeItem) => state.supplements.find((s) => s.id === item.supplement_id);
const bedtimeDone = (state: AppState, item: BedtimeItem, day: string) =>
  linked(state, item) ? isTaken(state, item.supplement_id as string, day) : state.bedtimeLogs.some((l) => l.item_id === item.id && l.day === day);
const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
const round1 = (n: number) => Math.round(n * 10) / 10;
const grams = (n: number) => `${round1(n)} g`;

const MAX_GRAMS = 3000;

function foodChange(raw: any, state: AppState): Change {
  const day = dayOf(raw, state.today);
  const slot = asSlot(text(raw.meal).toLowerCase().replace(/^snack$/, 'snacks')) ?? slotAt(state.nowMinute);
  const name = text(raw.name);
  if (!name) return no('I couldn’t tell which food you meant.');
  const servings = num(raw.servings);
  const known = state.foods.find((f) => same(f.name, name));
  // Its own numbers win over a loose match, which could be another food.
  const estimated = num(raw.kcal) !== null && num(raw.proteinG) !== null;
  const food = known ?? (estimated ? undefined : searchFoods(state.foods, name, 'all')[0]);

  if (food) {
    const amount = num(raw.grams) ?? (servings ?? 1) * (food.serving_g ?? 100);
    if (!between(amount, 1, MAX_GRAMS)) return no(`The amount of ${food.name} didn’t look right.`);
    const n = nutrients(food, amount);
    const counted = num(raw.grams) === null && food.serving_label && food.serving_g;
    return {
      type: 'food', day, slot, name: food.name, estimate: food.estimate,
      amount: counted ? `${round1(servings ?? 1)} x ${food.serving_label} (${grams(amount)})` : grams(amount),
      foods: [{ label: food.name, quantity_g: round1(amount), kcal: n.kcal, protein_g: n.protein, carbs_g: n.carbs, fat_g: n.fat, food_id: food.id }],
    };
  }

  const amount = num(raw.grams);
  const [kcal, protein, carbs, fat] = [num(raw.kcal), num(raw.proteinG), num(raw.carbsG), num(raw.fatG)];
  // Protein, carbs and fat can't weigh more than the food or hold more energy than it.
  const possible =
    between(kcal, 0, 5000) && between(protein, 0, 300) && between(carbs ?? 0, 0, 800) && between(fat ?? 0, 0, 400) &&
    protein * 4 <= kcal * 1.2 + 10 &&
    (amount === null || (between(amount, 1, MAX_GRAMS) && protein + (carbs ?? 0) + (fat ?? 0) <= amount * 1.05 && kcal <= amount * 9.2));
  if (!possible) return no(`I don’t have good numbers for ${name}. You can add it as a food in Meals.`);
  return {
    type: 'food', day, slot, name, estimate: true, amount: amount === null ? '' : grams(amount),
    foods: [{ label: name, quantity_g: amount, kcal: Math.round(kcal), protein_g: round1(protein), carbs_g: carbs === null ? null : round1(carbs), fat_g: fat === null ? null : round1(fat), food_id: null }],
  };
}

function check(raw: any, state: AppState, data: TrainerData, catalog: CatalogName[]): Change {
  const { today } = state;
  const unit = state.unit ?? 'kg';
  switch (raw.type) {
    case 'log_food':
      return foodChange(raw, state);

    case 'log_saved_meal': {
      const meal = state.savedMeals.find((m) => same(m.name, text(raw.name)));
      if (!meal || !meal.foods.length) return no('I couldn’t find that saved meal.');
      return { type: 'food', day: dayOf(raw, today), slot: asSlot(text(raw.meal).toLowerCase()) ?? meal.slot, name: meal.name, amount: meal.foods.map((f) => f.label).join(', '), estimate: false, foods: meal.foods };
    }

    case 'edit_food': {
      const log = find('F', state.foodLogs, raw.ref, 'food');
      const slot = asSlot(text(raw.meal).toLowerCase()) ?? log.slot;
      const serving = state.foods.find((f) => f.id === log.food_id)?.serving_g;
      const servings = num(raw.servings);
      const amount = num(raw.grams) ?? (servings !== null && serving ? servings * serving : null);
      if (amount !== null && !between(amount, 1, MAX_GRAMS)) return no(`The amount of ${log.label} didn’t look right.`);
      if (servings !== null && amount === null) return no(`I don’t know how much one serving of ${log.label} weighs. Tell me the grams.`);
      if (amount !== null && !log.quantity_g) return no(`${log.label} was logged without an amount, so I can’t change it. Remove it and add it again.`);
      const changed = amount !== null && round1(amount) !== log.quantity_g ? round1(amount) : null;
      if (changed === null && slot === log.slot) return no(`${log.label} is already like that.`);
      return { type: 'foodEdit', id: log.id, day: log.day, name: log.label, slot, fromSlot: log.slot, grams: changed, fromGrams: log.quantity_g };
    }

    case 'remove_food': {
      const log = find('F', state.foodLogs, raw.ref, 'food');
      return { type: 'foodRemove', id: log.id, day: log.day, name: log.label, slot: log.slot };
    }

    case 'add_water': {
      const ml = num(raw.ml);
      if (!between(ml, 10, 5000)) return no('I couldn’t tell how much water you meant.');
      return { type: 'water', day: dayOf(raw, today), ml: Math.round(ml) };
    }

    case 'remove_water': {
      const log = find('W', state.water, raw.ref, 'water');
      return { type: 'waterRemove', id: log.id, day: log.day, ml: log.ml };
    }

    case 'log_weight': {
      const kg = num(raw.kg);
      if (!between(kg, 30, 300)) return no('That body weight didn’t look right.');
      const day = dayOf(raw, today);
      const from = state.weights.find((w) => w.day === day)?.kg ?? null;
      const to = bodyKg(fromKg(kg, unit), unit);
      if (from === to) return no(`Your weight is already logged as ${weightText(to, unit)}.`);
      return { type: 'weight', day, kg: to, from };
    }

    case 'remove_weight': {
      const day = dayOf(raw, today);
      const entry = state.weights.find((w) => w.day === day);
      if (!entry) return no(`There’s no weight logged ${inlineDate(day, today)}.`);
      return { type: 'weightRemove', id: entry.id, day, kg: entry.kg };
    }

    case 'log_sleep': {
      const [bed, wake] = [minuteOf(raw.bed), minuteOf(raw.wake)];
      if (bed === null || wake === null) return no('To log sleep I need when you went to bed and when you woke up.');
      if (!between((wake - bed + DAY_MINUTES) % DAY_MINUTES, 30, 20 * 60)) return no('Those sleep times didn’t look right.');
      const day = dayOf(raw, today);
      return { type: 'sleep', day, bed, wake, replaces: state.sleep.some((s) => s.day === day) };
    }

    case 'remove_sleep': {
      const day = dayOf(raw, today);
      const entry = state.sleep.find((s) => s.day === day);
      if (!entry) return no(`There’s no sleep logged ${inlineDate(day, today)}.`);
      return { type: 'sleepRemove', id: entry.id, day };
    }

    case 'tick_supplement':
    case 'untick_supplement': {
      const s = find('S', state.supplements, raw.ref, 'supplement');
      const day = dayOf(raw, today);
      const taken = raw.type === 'tick_supplement';
      if (isTaken(state, s.id, day) === taken) return no(`${s.name} is ${taken ? 'already' : 'not'} ticked ${inlineDate(day, today)}.`);
      return { type: 'tick', id: s.id, name: s.name, day, taken };
    }

    case 'add_supplement': {
      const name = text(raw.name);
      if (!name) return no('I couldn’t tell which supplement you meant.');
      if (state.supplements.some((s) => same(s.name, name))) return no(`${name} is already on your list.`);
      return { type: 'supplementAdd', name, dose: text(raw.dose) || null, timing: text(raw.timing) || null };
    }

    case 'edit_supplement': {
      const s = find('S', state.supplements, raw.ref, 'supplement');
      const to = { name: text(raw.name) || s.name, dose: text(raw.dose) || s.dose, timing: text(raw.timing) || s.timing };
      if (to.name === s.name && to.dose === s.dose && to.timing === s.timing) return no(`${s.name} is already like that.`);
      return { type: 'supplementEdit', id: s.id, name: s.name, to };
    }

    case 'remove_supplement': {
      const s = find('S', state.supplements, raw.ref, 'supplement');
      return { type: 'supplementRemove', id: s.id, name: s.name };
    }

    case 'supplement_after_meal': {
      const s = find('S', state.supplements, raw.ref, 'supplement');
      const said = text(raw.meal).toLowerCase();
      const meal = asSlot(said);
      if (!meal && said !== 'none') return no(`I couldn’t tell which meal ${shortName(s.name)} comes after.`);
      if (meal === s.after) return no(`The reminder for ${shortName(s.name)} is already like that.`);
      return { type: 'afterMeal', id: s.id, name: shortName(s.name), meal };
    }

    case 'tick_bedtime':
    case 'untick_bedtime': {
      const item = find('B', state.bedtime, raw.ref, 'bedtime item');
      const day = raw.date == null || raw.date === '' ? state.evening : dayOf(raw, today);
      const done = raw.type === 'tick_bedtime';
      if (bedtimeDone(state, item, day) === done) return no(`${item.title} is ${done ? 'already' : 'not'} ticked.`);
      // Ticked on the supplement list, so it never counts twice.
      const supplement = linked(state, item);
      if (supplement) return { type: 'tick', id: supplement.id, name: supplement.name, day, taken: done };
      return { type: 'bedtimeTick', id: item.id, name: item.title, day, done };
    }

    case 'add_bedtime': {
      const name = text(raw.name);
      if (!name) return no('I couldn’t tell what to add to your bedtime list.');
      if (state.bedtime.some((b) => same(b.title, name))) return no(`${name} is already on your bedtime list.`);
      const weekdays = weekdaysOf(raw.weekdays) ?? null;
      if (weekdays?.length === 0) return no(`I couldn’t tell which days ${name} is on.`);
      const supplement = state.supplements.find((s) => same(s.name, name) || same(shortName(s.name), name));
      if (supplement && state.bedtime.some((b) => b.supplement_id === supplement.id)) return no(`${name} is already on your bedtime list.`);
      return { type: 'bedtimeAdd', name, weekdays, supplementId: supplement?.id ?? null };
    }

    case 'edit_bedtime': {
      const item = find('B', state.bedtime, raw.ref, 'bedtime item');
      const weekdays = weekdaysOf(raw.weekdays);
      if (weekdays?.length === 0) return no(`${item.title} needs at least one day. You can ask me to remove it instead.`);
      const from = { name: item.title, weekdays: item.weekdays };
      const to = { name: text(raw.name) || item.title, weekdays: weekdays === undefined ? item.weekdays : weekdays };
      if (JSON.stringify(to) === JSON.stringify(from)) return no(`${item.title} is already like that.`);
      return { type: 'bedtimeEdit', id: item.id, from, to };
    }

    case 'remove_bedtime': {
      const item = find('B', state.bedtime, raw.ref, 'bedtime item');
      return { type: 'bedtimeRemove', id: item.id, name: item.title };
    }

    case 'add_activity': {
      const title = text(raw.name);
      const minute = minuteOf(raw.time);
      if (!title) return no('I couldn’t tell what to add to your routine.');
      if (minute === null) return no(`I need a time for ${title}.`);
      const weekdays = weekdaysOf(raw.weekdays) ?? null;
      if (weekdays?.length === 0) return no(`I couldn’t tell which days ${title} is on.`);
      const kind: PlanKind = PLAN_KINDS.find((k) => k === raw.kind && k !== 'bedtime') ?? 'other';
      return { type: 'planAdd', item: { title, kind, minute, weekdays, remind: raw.remind !== false } };
    }

    case 'edit_activity': {
      const from = find('P', state.plan, raw.ref, 'activity');
      const minute = raw.time == null ? from.minute : minuteOf(raw.time);
      if (minute === null) return no(`I couldn’t tell the new time for ${from.title}.`);
      const weekdays = weekdaysOf(raw.weekdays);
      if (weekdays?.length === 0) return no(`${from.title} needs at least one day. You can ask me to remove it instead.`);
      const to: PlanItem = {
        ...from,
        title: text(raw.name) || from.title,
        minute,
        weekdays: weekdays === undefined ? from.weekdays : weekdays,
        remind: typeof raw.remind === 'boolean' ? raw.remind : from.remind,
      };
      if (JSON.stringify(to) === JSON.stringify(from)) return no(`${from.title} is already like that.`);
      return { type: 'planEdit', from, to };
    }

    case 'remove_activity': {
      const item = find('P', state.plan, raw.ref, 'activity');
      return { type: 'planRemove', id: item.id, name: item.title };
    }

    case 'change_activity_once': {
      const item = find('P', state.plan, raw.ref, 'activity');
      const day = dayOf(raw, today, 7);
      if (item.weekdays && !item.weekdays.includes(weekdayOf(day))) return no(`${item.title} isn’t planned ${inlineDate(day, today)}.`);
      const minute = raw.time == null ? undefined : minuteOf(raw.time);
      const status = ({ done: 'done', skipped: 'skipped', open: null } as const)[text(raw.status) as 'done' | 'skipped' | 'open'];
      if (item.kind === 'bedtime' && status === 'done') return no(`${item.title} is done once its list is. Tell me what you did from it.`);
      if (minute === null || (minute === undefined && status === undefined)) return no(`I couldn’t tell what to change about ${item.title}.`);
      if (status === 'done' && day > today) return no(`${item.title} can’t be done before its day.`);
      return { type: 'planDay', id: item.id, name: item.title, day, ...(status === undefined ? {} : { status }), ...(minute === undefined ? {} : { minute }) };
    }

    case 'daily_review_reminder': {
      const minute = raw.time == null ? state.review.minute : minuteOf(raw.time);
      if (raw.time != null && minute === null) return no('I couldn’t tell the time for the evening reminder.');
      const remind = typeof raw.remind === 'boolean' ? raw.remind : true;
      if (remind === state.review.remind && minute === state.review.minute) return no('The evening reminder is already like that.');
      return { type: 'review', remind, minute };
    }

    case 'log_set': {
      const at = references(data.routine).entries.get(text(raw.exercise).toUpperCase());
      if (!at) return no('I can only log sets for exercises in your training plan.');
      if (dayOf(raw, today) !== today) return no('I can only log sets for today.');
      const [weight, reps, count] = [num(raw.weightKg), num(raw.reps), num(raw.sets) ?? 1];
      if (!between(weight, 0, 500) || !between(reps, 1, 100) || !between(count, 1, 10)) return no(`I need the weight and reps for ${at.entry.name}.`);
      return { type: 'sets', dayId: at.day.id, dayName: at.day.name, exerciseId: at.entry.exerciseId, name: at.entry.name, weight: snapKg(weight, unit, 0.25), reps: Math.round(reps), count: Math.round(count) };
    }

    case 'remove_set': {
      const s = find('X', state.sets, raw.ref, 'set');
      return { type: 'setRemove', id: s.id, name: s.name, weight: s.weight, reps: s.reps };
    }

    case 'start_workout': {
      const day = raw.day ? references(data.routine).days.get(text(raw.day).toUpperCase()) : data.routine.find((d) => d.weekday === weekdayOf(today));
      if (!day || !day.entries.length) return no('Today is a rest day. Tell me which workout to start.');
      return { type: 'start', dayId: day.id, dayName: day.name };
    }

    case 'finish_workout': {
      const open = state.workout.find((w) => !w.ended);
      if (!open) return no('There’s no workout running to finish.');
      return { type: 'finish', id: open.id };
    }

    case 'move_workout_day': {
      const day = references(data.routine).days.get(text(raw.day).toUpperCase());
      const weekday = weekdaysOf(raw.weekdays)?.[0];
      if (!day || !weekday) return no('I couldn’t tell which workout to move, or to which day.');
      if (day.weekday === weekday) return no(`${day.name} is already on ${WEEKDAYS_LONG[weekday - 1]}.`);
      const other = data.routine.find((d) => d.weekday === weekday);
      return { type: 'moveWorkout', dayId: day.id, dayName: day.name, from: day.weekday, weekday, other: other ? { id: other.id, name: other.name } : null };
    }

    case 'set_target': {
      const value = num(raw.value);
      if (raw.target === 'weight') {
        if (!between(value, 30, 300)) return no('That target weight didn’t look right.');
        const kg = bodyKg(fromKg(value, unit), unit);
        if (kg === state.targetWeightKg) return no('That is already your target weight.');
        return { type: 'goalWeight', from: state.targetWeightKg, kg };
      }
      const target = raw.target as keyof typeof LIMITS;
      const limit = Object.hasOwn(LIMITS, target) ? LIMITS[target] : null;
      const from = limit && { calories: data.profile.kcal, protein: data.profile.proteinLowG, water: data.profile.waterMl }[target];
      if (!limit || !from || value === null) return no('I couldn’t tell which target to change.');
      if (!between(value, limit.low, limit.high)) return no(`I can set daily ${target} between ${limit.low.toLocaleString('en-US')} and ${limit.high.toLocaleString('en-US')}${{ calories: ' kcal', protein: ' g', water: ' ml' }[target]}.`);
      if (Math.round(value) === from) return no(`Your daily ${target} target is already that.`);
      return { type: 'routine', action: { type: 'target', target, from, to: Math.round(value) } };
    }
  }
  if (ROUTINE_TYPES.includes(raw.type)) {
    const action = checkAction(raw, data, catalog);
    if (action) return { type: 'routine', action };
    return no('One change to your training plan didn’t fit. Try it on the Routine tab.');
  }
  return no('One thing you asked for isn’t something I can change.');
}

// Two changes to the same row would undo each other, so the first one wins.
const target = (c: Change) => {
  if (c.type === 'food' || c.type === 'water' || c.type === 'sets') return null; // two of these add up
  if (c.type === 'planEdit') return `planEdit ${c.from.id}`;
  if (c.type === 'tick' || c.type === 'bedtimeTick' || c.type === 'planDay') return `${c.type} ${c.id} ${c.day}`;
  if (c.type === 'afterMeal') return `afterMeal ${c.id}`;
  if ('id' in c) return `row ${c.id}`;
  return JSON.stringify(c);
};

export function checkChanges(raw: unknown, state: AppState, data: TrainerData, catalog: CatalogName[], newId: () => string): ChangeSet | null {
  if (!Array.isArray(raw) || !raw.length) return null;
  const changes: Change[] = [];
  const problems = new Set<string>();
  const seen = new Set<string>();
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    try {
      const change = check(item, state, data, catalog);
      const key = target(change);
      if (key !== null && seen.has(key)) continue;
      if (key !== null) seen.add(key);
      changes.push(change);
    } catch (e) {
      if (!(e instanceof Problem)) throw e;
      problems.add(e.message);
    }
  }
  if (changes.length > MAX_CHANGES) problems.add(`That was a lot at once, so only the first ${MAX_CHANGES} are here.`);
  if (!changes.length && !problems.size) return null;
  return { id: newId(), kind: 'changes', changes: changes.slice(0, MAX_CHANGES), problems: [...problems], status: 'open' };
}

// ------------------------------------------------------------------- words
const litres = (ml: number) => (ml >= 1000 ? `${Number((ml / 1000).toFixed(2))} L` : `${ml} ml`);
const lift = (weight: number, reps: number, unit: Unit) => `${weight > 0 ? weightText(weight, unit) : 'Bodyweight'} for ${reps} ${reps === 1 ? 'rep' : 'reps'}`;
const daysLong = (days: number[] | null) => {
  if (!days) return 'Every day';
  const names = days.map((d) => (days.length > 2 ? WEEKDAYS : WEEKDAYS_LONG)[d - 1]);
  return names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0];
};

export type ChangeLook = 'add' | 'change' | 'remove' | 'done' | 'go';

// What the card says about one change.
export function describeChange(change: Change, today: string, unit: Unit = 'kg'): { title: string; detail: string; look: ChangeLook } {
  const on = (day: string) => (day === today ? '' : `, ${inlineDate(day, today)}`);
  const say = (look: ChangeLook, title: string, ...parts: (string | false | null)[]) => ({ look, title, detail: parts.filter(Boolean).join(', ') });
  switch (change.type) {
    case 'food': {
      const sum = (pick: (f: LoggedFood) => number | null) => Math.round(change.foods.reduce((total, f) => total + (pick(f) ?? 0), 0));
      const kcal = change.foods.some((f) => f.kcal !== null) && `${sum((f) => f.kcal)} kcal`;
      return say('add', change.name, `${SLOT_LABEL[change.slot]}${on(change.day)}`, change.amount, kcal, `${sum((f) => f.protein_g)} g protein`, change.estimate && 'estimated');
    }
    case 'foodEdit':
      return say(
        'change', change.name,
        change.grams !== null && `${grams(change.grams)} instead of ${grams(change.fromGrams ?? 0)}`,
        change.slot !== change.fromSlot ? `moves from ${SLOT_LABEL[change.fromSlot].toLowerCase()} to ${SLOT_LABEL[change.slot].toLowerCase()}` : SLOT_LABEL[change.slot] + on(change.day)
      );
    case 'foodRemove':
      return say('remove', `Remove ${change.name}`, `${SLOT_LABEL[change.slot]}${on(change.day)}`);
    case 'water':
      return say('add', 'Water', litres(change.ml) + on(change.day));
    case 'waterRemove':
      return say('remove', 'Remove water', litres(change.ml) + on(change.day));
    case 'weight':
      return say('add', 'Body weight', `${weightText(change.kg, unit)}${change.from === null ? '' : ` instead of ${weightText(change.from, unit)}`}${on(change.day)}`);
    case 'weightRemove':
      return say('remove', 'Remove body weight', `${weightText(change.kg, unit)}${on(change.day)}`);
    case 'sleep': {
      const asleep = (change.wake - change.bed + DAY_MINUTES) % DAY_MINUTES;
      return say(
        'add', 'Sleep',
        `${formatTime(change.bed)} to ${formatTime(change.wake)}${on(change.day)}`,
        `${Math.floor(asleep / 60)} h${asleep % 60 ? ` ${asleep % 60} min` : ''}`,
        change.replaces && 'replaces what you logged'
      );
    }
    case 'sleepRemove':
      return say('remove', 'Remove sleep', `The night before ${change.day === today ? 'today' : inlineDate(change.day, today)}`);
    case 'tick':
      return say(change.taken ? 'done' : 'change', change.name, `${change.taken ? 'Taken' : 'Not taken'}${change.day === today ? ' today' : on(change.day)}`);
    case 'supplementAdd':
      return say('add', `Add ${change.name}`, 'To your supplements', change.dose, change.timing);
    case 'supplementEdit':
      return say('change', change.name, change.to.name !== change.name && `Renamed ${change.to.name}`, change.to.dose, change.to.timing);
    case 'supplementRemove':
      return say('remove', `Remove ${change.name}`, 'From your supplements. Past days keep their ticks');
    case 'afterMeal':
      return say('change', change.name, change.meal ? `Reminder after ${SLOT_LABEL[change.meal].toLowerCase()}` : 'No reminder after a meal');
    case 'bedtimeTick':
      return say(change.done ? 'done' : 'change', change.name, `${change.done ? 'Done' : 'Not done'}, before bed`);
    case 'bedtimeAdd':
      return say('add', `Add ${change.name}`, 'To your bedtime list', daysLong(change.weekdays).replace(/^Every/, 'every'));
    case 'bedtimeEdit':
      return say(
        'change', change.from.name,
        change.to.name !== change.from.name && `Renamed ${change.to.name}`,
        JSON.stringify(change.to.weekdays) !== JSON.stringify(change.from.weekdays) && daysLong(change.to.weekdays),
        'before bed'
      );
    case 'bedtimeRemove':
      return say('remove', `Remove ${change.name}`, 'From your bedtime list for good');
    case 'planAdd':
      return say('add', `Add ${change.item.title}`, `${formatTime(change.item.minute)}`, change.item.kind === 'workout' && !change.item.weekdays ? 'training days' : daysLong(change.item.weekdays).replace(/^Every/, 'every'), change.item.remind ? 'with a reminder' : 'no reminder');
    case 'planEdit': {
      const { from, to } = change;
      return say(
        'change', from.title,
        to.title !== from.title && `Renamed ${to.title}`,
        to.minute !== from.minute && `${formatTime(to.minute)} instead of ${formatTime(from.minute)}`,
        JSON.stringify(to.weekdays) !== JSON.stringify(from.weekdays) && daysLong(to.weekdays),
        to.remind !== from.remind && `Reminder ${to.remind ? 'on' : 'off'}`
      );
    }
    case 'planRemove':
      return say('remove', `Remove ${change.name}`, 'From your routine for good, with its reminders');
    case 'planDay': {
      const when = change.day === today ? 'today' : change.day > today && daysBetween(today, change.day) === 1 ? 'tomorrow' : inlineDate(change.day, today);
      return say(
        change.status === 'done' ? 'done' : 'change', change.name,
        change.minute !== undefined && `${formatTime(change.minute)}, only ${when}`,
        change.status !== undefined && `${change.status === 'done' ? 'Done' : change.status === 'skipped' ? 'Skipped' : 'Not done'} ${when}`
      );
    }
    case 'review':
      return say('change', 'Evening review reminder', change.remind ? 'On' : 'Off', change.remind && change.minute !== null && formatTime(change.minute));
    case 'sets':
      return say('add', change.name, change.count > 1 && `${change.count} sets`, lift(change.weight, change.reps, unit));
    case 'setRemove':
      return say('remove', `Remove a set of ${change.name}`, lift(change.weight, change.reps, unit));
    case 'finish':
      return say('done', 'Finish your workout');
    case 'start':
      return say('go', `Start ${change.dayName}`, 'Opens the workout');
    case 'moveWorkout':
      return say('change', change.dayName, `Moves to ${WEEKDAYS_LONG[change.weekday - 1]}`, change.other && `${change.other.name} moves to ${change.from ? WEEKDAYS_LONG[change.from - 1] : 'no fixed day'}`);
    case 'goalWeight':
      return say('change', 'Target weight', `${weightText(change.kg, unit)}${change.from === null ? '' : ` instead of ${weightText(change.from, unit)}`}`);
    case 'routine': {
      const { title, detail } = describe(change.action, unit);
      return say(change.action.type === 'remove' ? 'remove' : change.action.type === 'add' ? 'add' : 'change', title, detail);
    }
  }
}

// What the AI is told became of a card, so "make it three" makes sense later.
export function changeNote(set: ChangeSet, today: string, unit: Unit = 'kg'): string {
  const what = set.changes.map((c) => {
    const { title, detail } = describeChange(c, today, unit);
    return detail ? `${title}: ${detail}` : title;
  });
  const became = { open: 'not confirmed yet', accepted: 'confirmed and saved', dismissed: 'not saved' }[set.status];
  return [what.length ? `[Card, ${became}: ${what.join('; ')}]` : '', ...set.problems.map((p) => `[The app: ${p}]`)].filter(Boolean).join(' ');
}

// "Yes" said or typed to an open card confirms it, without asking the AI.
// Only when that is all that was said: "yes, but two eggs" is for the AI.
const only = (words: string) => {
  const all = new RegExp(`^(?:(?:${words})(?:\\s+|$))+$`);
  return (message: string) => all.test(message.toLowerCase().replace(/[’']/g, '').replace(/[.,!]/g, ' ').trim());
};
const EXTRA = 'please|thanks|thank you|the flame|flame';
const yes = 'yes|yeah|yep|yup|ok|okay|sure|confirm|confirmed|confirm it|correct|haan|han|ji|do it|go ahead|save|save it|log it|start it|please do|kar do|theek hai';
const nope = 'no|nope|nah|cancel|cancel it|stop|dont|dont save|dont save it|dont do it|never ?mind|nahi|nahin|leave it';
const extraOnly = only(EXTRA);
export const isYes = (message: string) => only(`${yes}|${EXTRA}`)(message) && !extraOnly(message);
export const isNo = (message: string) => only(`${nope}|${EXTRA}`)(message) && !extraOnly(message);

// Nothing is saved by a card that only opens a workout.
export const startsOnly = (set: ChangeSet) => set.changes.every((c) => c.type === 'start');

const READ_OUT = 4;

// The card, read aloud, for when you spoke instead of typed.
export function spokenChanges(set: ChangeSet, today: string, unit: Unit = 'kg'): string {
  const said = set.changes.slice(0, READ_OUT).map((c) => {
    const { title, detail } = describeChange(c, today, unit);
    // Calories and protein are on the card; aloud they only get in the way.
    return c.type === 'food' ? `${title}, ${SLOT_LABEL[c.slot]}, ${c.amount.replace(/ \(.*\)$/, '').replace(/ x 1 /, ' ').replace(/ x /, ' times ')}` : [title, detail].filter(Boolean).join(', ');
  });
  const more = set.changes.length - said.length;
  return [
    ...said.map((s) => `${s}.`),
    more > 0 ? `And ${more} more.` : '',
    ...set.problems,
    startsOnly(set) ? 'Should I start it?' : 'Should I save it?',
  ].filter(Boolean).join(' ');
}

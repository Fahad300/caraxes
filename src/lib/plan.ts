// Your day as a list of timed activities, and the reminders that follow from
// it. Pure functions, tested in scripts/plan.test.mjs.
import { bedtimeItemsOn, isTicked, listText, shortName, type BedtimeItem, type Ticks } from './bedtime';
import { SLOT_LABEL, asSlot, foodByItem, slotOfItem, slotOfLog, totalsOf, type FoodLog, type MealSlot, type Totals } from './meals';
import { DAY_MINUTES, formatTime, minuteOfDay } from './time';

export const PLAN_KINDS = ['meal', 'workout', 'water', 'supplements', 'weight', 'bedtime', 'sleep', 'other'] as const;
export type PlanKind = (typeof PLAN_KINDS)[number];

export interface PlanItem {
  id: string;
  title: string;
  kind: PlanKind;
  minute: number; // since midnight
  weekdays: number[] | null; // 1 = Monday ... 7 = Sunday; null = every day (for a workout, every training day)
  remind: boolean;
}

// What was different on one day: another time, ticked off, or skipped.
export interface PlanChange {
  item_id: string;
  day: string; // YYYY-MM-DD
  minute: number | null;
  status: 'done' | 'skipped' | null;
}

export interface PlanEntry {
  item: PlanItem;
  minute: number;
  moved: boolean; // at another time than usual, just for this day
  status: PlanChange['status'];
  note: string | null;
  food: Totals | null; // what was logged for this meal
  checklist: { done: number; total: number } | null; // how far the bedtime list is
}

// The three that remind you from the start. Everything else can be switched on.
export const STARTING_REMINDERS = ['plan-gym', 'plan-dinner', 'plan-before-bed'];

// Where everyone starts. Fixed ids, so the list is the same until it is edited.
export const DEFAULT_PLAN: PlanItem[] = (
  [
    ['breakfast', 'Breakfast', 'meal', 11, 0],
    ['water-1', 'Drink water', 'water', 13, 0],
    ['lunch', 'Lunch', 'meal', 15, 0],
    ['water-2', 'Drink water', 'water', 17, 0],
    ['gym', 'Gym', 'workout', 18, 30],
    ['supplements', 'Supplements', 'supplements', 20, 30],
    ['dinner', 'Dinner', 'meal', 21, 30],
    ['before-bed', 'Before bed', 'bedtime', 23, 0],
    ['bed', 'Bed', 'sleep', 23, 30],
  ] as const
).map(([id, title, kind, hour, minute]) => ({
  id: `plan-${id}`,
  title,
  kind,
  minute: hour * 60 + minute,
  weekdays: null,
  remind: STARTING_REMINDERS.includes(`plan-${id}`),
}));

export interface Plan {
  items: PlanItem[];
  changes: PlanChange[];
  workouts: Record<number, string>; // weekday -> what you train
  eaten?: { day: string; logs: FoodLog[] }; // today's food
  bedtime?: BedtimeItem[];
  ticks?: Ticks; // supplements and the bedtime list, from yesterday on
}

// How far the bedtime list is on one day, or null when it has nothing that day.
function bedtimeOn(plan: Plan, day: string, weekday: number) {
  if (!plan.bedtime || !plan.ticks) return undefined;
  const items = bedtimeItemsOn(plan.bedtime, weekday);
  if (!items.length) return null;
  const ticks = plan.ticks;
  return { items, left: items.filter((i) => !isTicked(i, day, ticks)) };
}

// Everything on one day, in time order. A meal is done once food is logged for
// it, and the bedtime list once all of it is ticked, so the routine always says
// the same as their own pages.
export function planFor(plan: Plan, day: string, weekday: number): PlanEntry[] {
  const bedtime = bedtimeOn(plan, day, weekday);
  const entries = plan.items
    .filter((item) => item.kind !== 'bedtime' || bedtime !== null)
    .filter((item) =>
      item.weekdays ? item.weekdays.includes(weekday) : item.kind !== 'workout' || weekday in plan.workouts
    )
    .map((item): PlanEntry => {
      const change = plan.changes.find((c) => c.item_id === item.id && c.day === day);
      const minute = change?.minute ?? item.minute;
      const list = item.kind === 'bedtime' ? bedtime : null;
      return {
        item,
        minute,
        moved: minute !== item.minute,
        status: list && !list.left.length ? 'done' : (change?.status ?? null),
        note: item.kind === 'workout' ? (plan.workouts[weekday] ?? null) : null,
        food: null,
        checklist: list ? { done: list.items.length - list.left.length, total: list.items.length } : null,
      };
    })
    .sort((a, b) => a.minute - b.minute);
  if (plan.eaten?.day !== day) return entries;

  const meals = entries
    .filter((e) => e.item.kind === 'meal')
    .map((e) => ({ id: e.item.id, slot: slotOfItem(e.item), minute: e.minute }));
  const eaten = foodByItem(meals, plan.eaten.logs);
  return entries.map((e) => {
    const logs = eaten.get(e.item.id);
    return logs ? { ...e, status: 'done', food: totalsOf(logs) } : e;
  });
}

// An activity stays "now" for a while after its time before the next takes over.
const NOW_FOR_MINUTES = 45;

// The one to do next, or undefined when the rest of the day is done.
export const nextEntry = (entries: PlanEntry[], nowMinute: number) =>
  entries.find((e) => e.status === null && e.minute > nowMinute - NOW_FOR_MINUTES);

// "Now", "in 25 min", "in 2 h 10 min".
export function untilText(minute: number, nowMinute: number): string {
  const left = minute - nowMinute;
  if (left <= 0) return 'Now';
  const hours = Math.floor(left / 60);
  const minutes = left % 60;
  return `in ${[hours ? `${hours} h` : '', minutes ? `${minutes} min` : ''].filter(Boolean).join(' ')}`;
}

// How much of the day is done. Skipping something takes it off the list, so the
// ring can still close.
export function dayProgress(entries: PlanEntry[]): { done: number; total: number } {
  return {
    done: entries.filter((e) => e.status === 'done').length,
    total: entries.filter((e) => e.status !== 'skipped').length,
  };
}

export interface Reminder {
  id: string;
  at: Date;
  title: string;
  body: string;
  kind: PlanKind | 'review' | 'comeback';
  slot?: MealSlot; // the meal to open
  day: string; // the day it is about, which a late review can outlast
  weekly?: boolean; // comes back every week until the app is opened
}

export const REMINDER_PREFIX = 'plan:';

const BODY: Record<PlanKind, string> = {
  meal: 'Time to eat. Log it when you’re done.',
  workout: 'Time to train.',
  water: 'Have a glass and log it.',
  supplements: 'Take them and tick them off.',
  weight: 'Step on the scale and log it.',
  bedtime: 'Go through your list for tonight.',
  sleep: 'Time to wind down.',
  other: 'It’s time.',
};

const dateKey = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

const BEFORE_BED = 30;
const REVIEW_EARLY_MS = 2 * 60 * 60_000;
const NO_BEDTIME = 22 * 60 + 30;
// A time this early belongs to the night before.
const NIGHT_ENDS = 5 * 60;

export interface ReviewReminder {
  minute: number | null; // null follows your bedtime
  done: Record<string, string>; // reviewed days, and when that was
}

const late = (minute: number) => (minute < NIGHT_ENDS ? minute + DAY_MINUTES : minute);

// The day whose evening it still is: at 12:30 AM, the one that just ended.
export function eveningOf(now: Date): { day: string; weekday: number } {
  const evening = new Date(now.getFullYear(), now.getMonth(), now.getDate(), now.getHours(), now.getMinutes() - NIGHT_ENDS);
  return { day: dateKey(evening), weekday: ((evening.getDay() + 6) % 7) + 1 };
}

// The bedtime reminder that already brings The Flame's report on that weekday,
// so the report needs no reminder of its own.
export const bedtimeWithReport = (plan: Plan, day: string, weekday: number): PlanEntry | undefined =>
  bedtimeItemsOn(plan.bedtime ?? [], weekday).some((i) => i.opens === 'flame')
    ? planFor(plan, day, weekday).find((e) => e.item.kind === 'bedtime' && e.item.remind)
    : undefined;

const AFTER_MEAL = 10;
const MEAL_NOT_LOGGED = 60;
const EARLY_MEAL = 2 * 60;
const USUAL_MEAL: Record<MealSlot, number> = { breakfast: 11 * 60, lunch: 15 * 60, snacks: 18 * 60, dinner: 21 * 60 + 30 };

// What is taken after a meal: shortly after the meal is logged, or an hour
// after its time when it isn't.
function afterMeals(plan: Plan, day: string, entries: PlanEntry[]): { slot: MealSlot; minute: number; names: string[]; logged: boolean }[] {
  const bySlot = new Map<MealSlot, string[]>();
  for (const s of plan.ticks?.supplements ?? []) {
    const slot = asSlot(s.remind_after);
    if (!slot || plan.ticks?.taken.some((t) => t.supplement_id === s.id && t.taken_on === day)) continue;
    bySlot.set(slot, [...(bySlot.get(slot) ?? []), shortName(s.name)]);
  }
  return [...bySlot].map(([slot, names]) => {
    const meals = entries.filter((e) => e.item.kind === 'meal' && slotOfItem(e.item) === slot);
    const planned = meals.length ? Math.max(...meals.map((e) => e.minute)) : USUAL_MEAL[slot];
    const eaten = (plan.eaten?.day === day ? plan.eaten.logs : [])
      .filter((l) => slotOfLog(l) === slot)
      .map((l) => minuteOfDay(new Date(l.logged_at)))
      .filter((minute) => minute >= NIGHT_ENDS); // earlier is the night before
    // Food logged long before the meal is planned, not eaten.
    const last = eaten.length ? Math.max(...eaten) : null;
    const minute =
      last === null ? planned + MEAL_NOT_LOGGED : (last < planned - EARLY_MEAL ? planned : last) + AFTER_MEAL;
    return { slot, names, logged: last !== null, minute: Math.min(DAY_MINUTES - 1, minute) };
  });
}

// The supplements the general reminder is about: not those that come after a
// meal or on tonight's bedtime list. Undefined when there is no list to go by.
function supplementsLeft(plan: Plan, day: string, weekday: number, entries: PlanEntry[]): string[] | undefined {
  if (!plan.ticks?.supplements.length) return undefined;
  const { supplements, taken } = plan.ticks;
  const atBedtime = entries.some((e) => e.item.kind === 'bedtime') ? bedtimeItemsOn(plan.bedtime ?? [], weekday) : [];
  return supplements
    .filter((s) => !asSlot(s.remind_after) && !atBedtime.some((i) => i.supplement_id === s.id))
    .filter((s) => !taken.some((t) => t.supplement_id === s.id && t.taken_on === day))
    .map((s) => shortName(s.name));
}

function bodyOf(plan: Plan, day: string, weekday: number, { item, note }: PlanEntry, left: string[] | undefined): string {
  if (note) return `Today is ${note}.`;
  if (item.kind === 'supplements' && left) return `${listText(left)}.`;
  const bedtime = item.kind === 'bedtime' ? bedtimeOn(plan, day, weekday) : null;
  return bedtime?.left.length ? `${listText(bedtime.left.map((i) => i.title))}.` : BODY[item.kind];
}

// When a day is over: the time you set, or half an hour before bed. Past
// midnight it counts on, so 12:30 AM is 1470.
export function reviewMinute(plan: Plan, day: string, own: number | null): number {
  const [y, m, d] = day.split('-').map(Number);
  const weekday = ((new Date(y, m - 1, d).getDay() + 6) % 7) + 1;
  if (own !== null) return late(own);
  const beds = planFor(plan, day, weekday).filter((e) => e.item.kind === 'sleep').map((e) => late(e.minute));
  return beds.length ? Math.max(...beds) - BEFORE_BED : NO_BEDTIME;
}

// The reminders for the coming days, soonest first. iOS keeps at most 64
// waiting per app, and the rest timer needs room too, so the list is capped;
// it is topped up every time the app opens.
export function upcomingReminders(
  plan: Plan,
  now: Date,
  { days = 7, limit = 56, review = null }: { days?: number; limit?: number; review?: ReviewReminder | null } = {}
): Reminder[] {
  const reminders: Reminder[] = [];
  // From yesterday, whose review can fall after midnight.
  for (let i = -1; i < days; i += 1) {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
    const day = dateKey(date);
    const weekday = ((date.getDay() + 6) % 7) + 1;
    const entries = planFor(plan, day, weekday);
    const left = supplementsLeft(plan, day, weekday, entries);
    for (const entry of entries) {
      const { item, minute, status } = entry;
      if (!item.remind || status !== null) continue;
      if (item.kind === 'supplements' && left && !left.length) continue;
      // The bedtime list belongs to the evening, also when it is past midnight.
      const at = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 0, item.kind === 'bedtime' ? late(minute) : minute);
      if (at <= now) continue;
      reminders.push({
        id: `${REMINDER_PREFIX}${item.id}:${day}:${minute}`,
        at,
        title: `${item.title}, ${formatTime(minute)}`,
        body: bodyOf(plan, day, weekday, entry, left),
        kind: item.kind,
        slot: item.kind === 'meal' ? slotOfItem(item) : undefined,
        day,
      });
    }
    for (const { slot, minute, names, logged } of afterMeals(plan, day, entries)) {
      const at = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 0, minute);
      if (at <= now) continue;
      const meal = SLOT_LABEL[slot].toLowerCase();
      reminders.push({
        id: `${REMINDER_PREFIX}after-${slot}:${day}:${minute}`,
        at,
        title: `${listText(names)}, after ${meal}`,
        body: logged ? 'Take it now and tick it off.' : `No ${meal} logged yet. Take it once you’ve eaten.`,
        kind: 'supplements',
        day,
      });
    }
    if (review && !(review.minute === null && bedtimeWithReport(plan, day, weekday))) {
      const minute = reviewMinute(plan, day, review.minute);
      const at = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 0, minute);
      // An early look at the day doesn't replace the evening one.
      const reviewed = review.done[day] ? Date.parse(review.done[day]) >= at.getTime() - REVIEW_EARLY_MS : false;
      if (at <= now || reviewed) continue;
      reminders.push({
        id: `${REMINDER_PREFIX}review:${day}:${minute}`,
        at,
        title: 'Check your daily progress',
        body: 'The Flame has today’s score and your next steps.',
        kind: 'review',
        day,
      });
    }
  }
  return reminders.sort((a, b) => a.at.getTime() - b.at.getTime()).slice(0, limit);
}

const COME_BACK_DAYS = 6;
const COME_BACK_HOUR = 18;

// For when you stay away: the other reminders run out after a week, this one
// repeats and takes a single place. Opening the app moves it on, so it is never
// seen by anyone who comes every few days.
export function comeBackReminder(now: Date): Reminder {
  const at = new Date(now.getFullYear(), now.getMonth(), now.getDate() + COME_BACK_DAYS, COME_BACK_HOUR);
  return {
    id: `${REMINDER_PREFIX}comeback:${at.getDay()}`,
    at,
    title: 'Your plan is still here',
    body: 'One workout or one meal logged is enough to pick it up again.',
    kind: 'comeback',
    day: dateKey(at),
    weekly: true,
  };
}

// A later time today that never runs over into tomorrow.
export const pushBack = (minute: number, by: number) => Math.min(DAY_MINUTES - 5, minute + by);

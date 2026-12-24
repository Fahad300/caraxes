// Your day as a list of timed activities, and the reminders that follow from
// it. Pure functions, tested in scripts/plan.test.mjs.
import { foodByItem, slotOfItem, totalsOf, type FoodLog, type MealSlot, type Totals } from './meals';
import { DAY_MINUTES, formatTime } from './time';

export const PLAN_KINDS = ['meal', 'workout', 'water', 'supplements', 'weight', 'sleep', 'other'] as const;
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
}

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
    ['bed', 'Bed', 'sleep', 23, 30],
  ] as const
).map(([id, title, kind, hour, minute]) => ({
  id: `plan-${id}`,
  title,
  kind,
  minute: hour * 60 + minute,
  weekdays: null,
  remind: true,
}));

export interface Plan {
  items: PlanItem[];
  changes: PlanChange[];
  workouts: Record<number, string>; // weekday -> what you train
  eaten?: { day: string; logs: FoodLog[] }; // today's food
}

// Everything on one day, in time order. A meal is done once food is logged for
// it, so the routine and the Meals page always say the same.
export function planFor(plan: Plan, day: string, weekday: number): PlanEntry[] {
  const entries = plan.items
    .filter((item) =>
      item.weekdays ? item.weekdays.includes(weekday) : item.kind !== 'workout' || weekday in plan.workouts
    )
    .map((item): PlanEntry => {
      const change = plan.changes.find((c) => c.item_id === item.id && c.day === day);
      const minute = change?.minute ?? item.minute;
      return {
        item,
        minute,
        moved: minute !== item.minute,
        status: change?.status ?? null,
        note: item.kind === 'workout' ? (plan.workouts[weekday] ?? null) : null,
        food: null,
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
  kind: PlanKind | 'review';
  slot?: MealSlot; // the meal to open
  day: string; // the day it is about, which a late review can outlast
}

export const REMINDER_PREFIX = 'plan:';

const BODY: Record<PlanKind, string> = {
  meal: 'Time to eat. Log it when you’re done.',
  workout: 'Time to train.',
  water: 'Have a glass and log it.',
  supplements: 'Take them and tick them off.',
  weight: 'Step on the scale and log it.',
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

// When a day is over: the time you set, or half an hour before bed. Past
// midnight it counts on, so 12:30 AM is 1470.
export function reviewMinute(plan: Plan, day: string, own: number | null): number {
  const [y, m, d] = day.split('-').map(Number);
  const weekday = ((new Date(y, m - 1, d).getDay() + 6) % 7) + 1;
  const late = (minute: number) => (minute < NIGHT_ENDS ? minute + DAY_MINUTES : minute);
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
    for (const { item, minute, status, note } of planFor(plan, day, ((date.getDay() + 6) % 7) + 1)) {
      if (!item.remind || status !== null) continue;
      const at = new Date(date.getFullYear(), date.getMonth(), date.getDate(), Math.floor(minute / 60), minute % 60);
      if (at <= now) continue;
      reminders.push({
        id: `${REMINDER_PREFIX}${item.id}:${day}:${minute}`,
        at,
        title: `${item.title}, ${formatTime(minute)}`,
        body: note ? `Today is ${note}.` : BODY[item.kind],
        kind: item.kind,
        slot: item.kind === 'meal' ? slotOfItem(item) : undefined,
        day,
      });
    }
    if (review) {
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

// A later time today that never runs over into tomorrow.
export const pushBack = (minute: number, by: number) => Math.min(DAY_MINUTES - 5, minute + by);

// Your day as a list of timed activities, and the reminders that follow from
// it. Pure functions, tested in scripts/plan.test.mjs.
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
}

// Everything on one day, in time order.
export function planFor(plan: Plan, day: string, weekday: number): PlanEntry[] {
  return plan.items
    .filter((item) =>
      item.weekdays ? item.weekdays.includes(weekday) : item.kind !== 'workout' || weekday in plan.workouts
    )
    .map((item) => {
      const change = plan.changes.find((c) => c.item_id === item.id && c.day === day);
      const minute = change?.minute ?? item.minute;
      return {
        item,
        minute,
        moved: minute !== item.minute,
        status: change?.status ?? null,
        note: item.kind === 'workout' ? (plan.workouts[weekday] ?? null) : null,
      };
    })
    .sort((a, b) => a.minute - b.minute);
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

export interface Reminder {
  id: string;
  at: Date;
  title: string;
  body: string;
  kind: PlanKind;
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

// The reminders for the coming days, soonest first. iOS keeps at most 64
// waiting per app, and the rest timer needs room too, so the list is capped;
// it is topped up every time the app opens.
export function upcomingReminders(plan: Plan, now: Date, days = 7, limit = 56): Reminder[] {
  const reminders: Reminder[] = [];
  for (let i = 0; i < days; i += 1) {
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
      });
    }
  }
  return reminders.sort((a, b) => a.at.getTime() - b.at.getTime()).slice(0, limit);
}

// A later time today that never runs over into tomorrow.
export const pushBack = (minute: number, by: number) => Math.min(DAY_MINUTES - 5, minute + by);

// How saved data moves from one version of the app to the next. Each step runs
// once, in order, on data already in memory; store.ts keeps a copy first and
// writes the result in one go. An import from an older backup takes the same
// steps. Never change a step that has shipped: add the next number.
import { linkSupplements, type BedtimeItem } from '../bedtime';
import { DEFAULT_PLAN, STARTING_REMINDERS } from '../plan';
import { shortFocus } from '../program';
import { DAY_MINUTES } from '../time';
import { PROFILE_ADDED, SESSION_ADDED, SET_ADDED, TABLE_NAMES, freshProfile, freshRows, uuid, type Row, type Tables } from './schema';

type SupplementRow = Parameters<typeof linkSupplements>[1][number];

// The original program's long day names, shortened where they were saved. Only
// the name changes: ids stay, so every logged workout stays with its day.
function shortenDayNames(tables: Tables) {
  for (const day of tables.routine_days) Object.assign(day, { name: shortFocus(day.name), focus: shortFocus(day.focus) });
}

// Data saved before the bedtime list existed gets it once: its place in your
// day, half an hour before bed, and its ties to your supplements.
function addBedtime(tables: Tables) {
  if (!tables.plan_items.some((i) => i.kind === 'bedtime')) {
    const bed = tables.plan_items.find((i) => i.kind === 'sleep');
    const starter = DEFAULT_PLAN.filter((i) => i.kind === 'bedtime');
    tables.plan_items.push(...starter.map((i) => ({ ...i, minute: bed ? (bed.minute + DAY_MINUTES - 30) % DAY_MINUTES : i.minute })));
  }
  linkSupplements(tables.bedtime_items as BedtimeItem[], tables.supplements as SupplementRow[]);
}

const SAME_TAP_MS = 10_000;

// One record per set. A double tap could store a set twice: the exact repeat
// goes, anything else that shares a number gets the next free one.
function numberSets(tables: Tables) {
  const taken = new Map<string, Row>();
  const clashing: Row[] = [];
  const key = (s: Row, n: number) => `${s.session_id}|${s.exercise_id ?? s.exercise_name}|${n}`;
  tables.set_logs = tables.set_logs.filter((s) => {
    const first = taken.get(key(s, s.set_number));
    if (!first) {
      taken.set(key(s, s.set_number), s);
      return true;
    }
    const repeat =
      first.weight === s.weight &&
      first.reps === s.reps &&
      Math.abs(Date.parse(first.logged_at) - Date.parse(s.logged_at)) < SAME_TAP_MS;
    if (!repeat) clashing.push(s);
    return !repeat;
  });
  for (const s of clashing) {
    let n = 1;
    while (taken.has(key(s, n))) n += 1;
    s.set_number = n;
    taken.set(key(s, n), s);
  }
}

// XP moved from every set to finishing the workout. What was already trained
// keeps the XP it had, so nobody's level drops.
const OLD_XP_PER_SET = 10;
function keepOldXp(tables: Tables) {
  const counts = new Map<string, number>();
  for (const s of tables.set_logs) counts.set(s.session_id, (counts.get(s.session_id) ?? 0) + 1);
  for (const s of tables.workout_sessions) s.xp_fixed = (counts.get(s.id) ?? 0) * OLD_XP_PER_SET;
}

// Everything used to remind you, up to ten times a day. A list that was never
// changed goes to the three that matter; one you chose yourself stays.
function fewerReminders(tables: Tables) {
  if (!tables.plan_items.every((i) => i.remind)) return;
  for (const item of tables.plan_items) item.remind = STARTING_REMINDERS.includes(item.id);
}

const UPGRADES: ((tables: Tables, before: Partial<Tables>) => void)[] = [
  // 1: from one JSON record to a table each.
  (tables, before) => {
    shortenDayNames(tables);
    if (!before.bedtime_items) addBedtime(tables);
  },
  // 2: workouts that survive midnight, corrections and swaps.
  (tables) => {
    for (const s of tables.workout_sessions) Object.assign(s, { ...SESSION_ADDED(), ...s });
    for (const s of tables.set_logs) Object.assign(s, { ...SET_ADDED, ...s });
    numberSets(tables);
    keepOldXp(tables);
  },
  // 3: fewer reminders.
  fewerReminders,
  // 4: units, consent, and badges that are kept once earned.
  (tables) => {
    for (const p of tables.profiles) Object.assign(p, { ...PROFILE_ADDED, ...p, old_rewards: true });
  },
];

export const LATEST = UPGRADES.length;

export function upgrade(saved: Partial<Tables>, from: number): Tables {
  const tables: Tables = {};
  for (const name of TABLE_NAMES) tables[name] = saved[name] ?? freshRows(name);
  if (!tables.profiles.length) tables.profiles = [freshProfile()];
  for (const name of TABLE_NAMES) {
    const ids = new Set<string>();
    for (const row of tables[name]) {
      if (typeof row.id !== 'string' || ids.has(row.id)) row.id = uuid();
      ids.add(row.id);
    }
  }
  for (let version = from; version < LATEST; version += 1) UPGRADES[version](tables, saved);
  return tables;
}

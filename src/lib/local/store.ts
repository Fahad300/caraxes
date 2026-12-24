// The app's actual data store: an in-memory table set, mirrored to an
// on-device SQLite database so it survives restarts. Everything lives only
// on this device (see lib/local/client.ts for the query layer built on top).

import * as SQLite from 'expo-sqlite';

import { DEFAULT_BEDTIME, linkSupplements, type BedtimeItem } from '../bedtime';
import { DEFAULT_PLAN } from '../plan';
import { shortFocus } from '../program';
import { DAY_MINUTES } from '../time';

export type Row = Record<string, any>;

// A fixed single-device identity. There is no account system yet; every row
// is scoped to this id so a future sync layer can adopt it unchanged.
export const LOCAL_USER_ID = '00000000-0000-4000-8000-000000000001';

const TABLE_NAMES = [
  'profiles',
  'exercises',
  'routines',
  'routine_days',
  'routine_day_exercises',
  'workout_sessions',
  'set_logs',
  'foods',
  'meal_templates',
  'meal_template_items',
  'food_logs',
  'water_logs',
  'weight_entries',
  'sleep_logs',
  'supplements',
  'supplement_logs',
  'plan_items',
  'plan_changes',
  'bedtime_items',
  'bedtime_logs',
  'trainer_notes',
  'trainer_messages',
  'day_basis',
  'lift_targets',
  'journey_entries',
] as const;

export const tables: Record<string, Row[]> = {};

// What a table holds before anything was ever saved to it: empty, except your
// day and your bedtime list, which start from ones you can edit.
const STARTERS: Record<string, readonly object[]> = { plan_items: DEFAULT_PLAN, bedtime_items: DEFAULT_BEDTIME };
const freshRows = (name: string): Row[] => (STARTERS[name] ?? []).map((item) => ({ ...item }));

function freshProfile(): Row {
  return {
    id: LOCAL_USER_ID,
    display_name: null,
    protein_target_low_g: 155,
    protein_target_high_g: 195,
    water_target_ml: 3000,
    seeded_at: null,
    created_at: new Date().toISOString(),
    sex: null,
    date_of_birth: null,
    height_cm: null,
    goal_type: null,
    target_weight_kg: null,
    target_date: null,
    activity_level: null,
    session_minutes: 90,
    calorie_target: null,
    week_start: 1,
    default_rest_seconds: 90,
    onboarded_at: null,
    review_remind: true,
    review_minute: null,
    photo: null,
  };
}

function blankTables() {
  for (const name of TABLE_NAMES) tables[name] = freshRows(name);
  tables.profiles = [freshProfile()];
}

export function uuid(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = Math.floor(Math.random() * 16);
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

// ------------------------------------------------------------- persistence
// The whole table set is kept as one JSON blob in a single-row key/value
// table. That's simple and fast enough for this app's data volume, and keeps
// every table operation above (see client.ts) working on plain in-memory
// arrays instead of real SQL.
//
// openDatabaseSync only works once expo-sqlite's web worker has finished
// loading, which doesn't happen in time for a module-scope call - so the
// database is opened asynchronously and memoized instead, which works the
// same on every platform.

let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

function getDb(): Promise<SQLite.SQLiteDatabase> {
  if (!dbPromise) {
    dbPromise = SQLite.openDatabaseAsync('caraxes.db').then(async (db) => {
      await db.execAsync('CREATE TABLE IF NOT EXISTS kv (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL)');
      return db;
    });
  }
  return dbPromise;
}

async function writeTables(): Promise<void> {
  const db = await getDb();
  const json = JSON.stringify(tables);
  await db.runAsync(
    'INSERT INTO kv (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
    ['tables', json]
  );
}

// The original program's long day names, shortened where they were saved. Only
// the name changes: ids stay, so every logged workout stays with its day.
function shortenDayNames() {
  let changed = false;
  for (const day of tables.routine_days) {
    const name = shortFocus(day.name);
    const focus = shortFocus(day.focus);
    if (name === day.name && focus === day.focus) continue;
    Object.assign(day, { name, focus });
    changed = true;
  }
  if (changed) persist();
}

// Data saved before the bedtime list existed gets it once: its place in your
// day, half an hour before bed, and its ties to your supplements. Nothing that
// was saved is removed or replaced.
function addBedtime() {
  if (!tables.plan_items.some((i) => i.kind === 'bedtime')) {
    const bed = tables.plan_items.find((i) => i.kind === 'sleep');
    const starter = DEFAULT_PLAN.filter((i) => i.kind === 'bedtime');
    tables.plan_items.push(...starter.map((i) => ({ ...i, minute: bed ? (bed.minute + DAY_MINUTES - 30) % DAY_MINUTES : i.minute })));
  }
  linkSupplements(tables.bedtime_items as BedtimeItem[], tables.supplements as SupplementRow[]);
  persist();
}
type SupplementRow = Parameters<typeof linkSupplements>[1][number];

let hydrated = false;
let hydrating: Promise<void> | null = null;

export function hydrateStore(): Promise<void> {
  if (hydrated) return Promise.resolve();
  if (!hydrating) {
    hydrating = (async () => {
      const db = await getDb();
      const row = await db.getFirstAsync<{ value: string }>('SELECT value FROM kv WHERE key = ?', ['tables']);
      if (row) {
        const parsed = JSON.parse(row.value) as Record<string, Row[]>;
        for (const name of TABLE_NAMES) tables[name] = parsed[name] ?? freshRows(name);
        if (!tables.profiles.length) tables.profiles = [freshProfile()];
        shortenDayNames();
        if (!parsed.bedtime_items) addBedtime();
      } else {
        blankTables();
      }
      hydrated = true;
    })();
  }
  return hydrating;
}

let saveTimer: ReturnType<typeof setTimeout> | null = null;

// Debounced: a burst of mutations (e.g. seeding a routine) writes once.
export function persist() {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    saveTimer = null;
    writeTables().catch(() => {
      // Best effort: a failed write just means the next successful one wins.
    });
  }, 150);
}

// Erases everything (delete-account / reset) and writes the blank state
// immediately, so a restart right after doesn't resurrect the old data.
export async function resetStore() {
  blankTables();
  await writeTables();
}

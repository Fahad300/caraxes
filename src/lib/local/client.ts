// The app's real backend: an in-memory table set (persisted to SQLite by
// store.ts) exposed through a Supabase-query-builder-shaped API, so the data
// layer in lib/*.ts never has to know storage is local.
//
// It mirrors a Postgres schema where the app depends on it: column defaults,
// unique constraints, cascading deletes, the embedded selects, and the three
// SQL functions (seed_default_data, complete_onboarding, delete_my_account).

import { linkSupplements, type BedtimeItem } from '../bedtime';
import { CATALOG_EXERCISES } from './catalog';
import { LOCAL_USER_ID, persist, resetStore, tables, uuid, type Row } from './store';

type Result = { data: any; error: { message: string; code?: string } | null };
type Order = { col: string; asc: boolean; nullsFirst?: boolean };

const now = () => new Date().toISOString();

// The exercises table is custom rows plus the static catalog, merged only at
// read time (see store.ts for why the catalog itself isn't persisted).
function allExercises(): Row[] {
  return [...tables.exercises, ...CATALOG_EXERCISES];
}
function findExercise(id: string): Row | undefined {
  return tables.exercises.find((e) => e.id === id) ?? CATALOG_EXERCISES.find((e) => e.id === id);
}

// Per-table column defaults, as the real schema defines them.
const DEFAULTS: Record<string, () => Row> = {
  exercises: () => ({ user_id: LOCAL_USER_ID, source: 'custom', external_id: null, primary_muscles: [], secondary_muscles: [], instructions: [], images: [], created_at: now() }),
  routines: () => ({ is_active: false, created_at: now() }),
  routine_days: () => ({ weekday: null, focus: null, cardio_finisher: null, sort_order: 0 }),
  routine_day_exercises: () => ({ sort_order: 0, rest_seconds: null, per_side: false }),
  workout_sessions: () => ({ routine_day_id: null, started_at: now(), ended_at: null }),
  set_logs: () => ({ exercise_id: null, weight: null, reps: null, logged_at: now() }),
  foods: () => ({ user_id: LOCAL_USER_ID, source: 'custom', external_id: null, serving_g: null, serving_label: null, protein_g_per_100g: 0, kcal_per_100g: null, carbs_g_per_100g: null, fat_g_per_100g: null, food_group: null, created_at: now() }),
  meal_templates: () => ({ meal_slot: null, sort_order: 0 }),
  meal_template_items: () => ({ food_id: null, quantity_g: null, kcal: null, protein_g: 0, carbs_g: null, fat_g: null, sort_order: 0 }),
  food_logs: () => ({ logged_at: now(), meal_slot: null, quantity_g: null, protein_g: 0, carbs_g: null, fat_g: null, kcal: null, food_id: null, template_id: null }),
  water_logs: () => ({ logged_at: now() }),
  weight_entries: () => ({}),
  sleep_logs: () => ({ created_at: now() }),
  supplements: () => ({ dose: null, timing: null, protein_g: 0, sort_order: 0, is_active: true, remind_after: null }),
  supplement_logs: () => ({ logged_at: now() }),
  plan_items: () => ({ weekdays: null, remind: true }),
  plan_changes: () => ({ minute: null, status: null }),
  bedtime_items: () => ({ opens: null, supplement_id: null, weekdays: null, sort_order: 0 }),
  bedtime_logs: () => ({ logged_at: now() }),
  trainer_notes: () => ({ created_at: now() }),
  trainer_messages: () => ({ suggestions: [], created_at: now() }),
  day_basis: () => ({}),
  lift_targets: () => ({ created_at: now() }),
  journey_entries: () => ({ waist_cm: null, note: null, photos: [], weight_id: null, created_at: now() }),
};

// Columns that are unique together, as in the schema.
const UNIQUE: Record<string, string[][]> = {
  weight_entries: [['user_id', 'logged_on']],
  sleep_logs: [['user_id', 'logged_on']],
  supplement_logs: [['supplement_id', 'taken_on']],
  plan_changes: [['item_id', 'day']],
  bedtime_logs: [['item_id', 'day']],
  trainer_notes: [['key']],
  day_basis: [['day']],
  lift_targets: [['exercise_id']],
  journey_entries: [['day']],
};

function withDefaults(table: string, row: Row): Row {
  return { id: uuid(), user_id: LOCAL_USER_ID, ...(DEFAULTS[table]?.() ?? {}), ...row };
}

function likeToRegExp(pattern: string): RegExp {
  let out = '';
  for (let i = 0; i < pattern.length; i++) {
    const c = pattern[i];
    if (c === '\\' && i + 1 < pattern.length) {
      out += pattern[++i].replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    } else if (c === '%') out += '.*';
    else if (c === '_') out += '.';
    else out += c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }
  return new RegExp(`^${out}$`, 'i');
}

function compare(a: any, b: any): number {
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}

// Deleting a parent removes (or detaches) its children, like the foreign keys.
function cascadeDelete(table: string, removed: Row[]) {
  const ids = new Set(removed.map((r) => r.id));
  const drop = (child: string, column: string) => {
    const gone = tables[child].filter((r) => ids.has(r[column]));
    tables[child] = tables[child].filter((r) => !ids.has(r[column]));
    if (gone.length) cascadeDelete(child, gone);
  };
  if (table === 'routines') drop('routine_days', 'routine_id');
  if (table === 'routine_days') {
    drop('routine_day_exercises', 'day_id');
    for (const s of tables.workout_sessions) if (ids.has(s.routine_day_id)) s.routine_day_id = null;
  }
  if (table === 'plan_items') drop('plan_changes', 'item_id');
  if (table === 'bedtime_items') drop('bedtime_logs', 'item_id');
  if (table === 'supplements') drop('supplement_logs', 'supplement_id');
  if (table === 'workout_sessions') drop('set_logs', 'session_id');
  if (table === 'meal_templates') drop('meal_template_items', 'template_id');
  if (table === 'foods') {
    for (const t of ['food_logs', 'meal_template_items']) {
      for (const r of tables[t]) if (ids.has(r.food_id)) r.food_id = null;
    }
  }
}

// Results must be copies, as they would be from a real server. Handing out the
// live rows lets a later in-place write change data React Query has cached; the
// refetch then compares equal and the screens reading it never re-render.
const snapshot = (rows: Row[]): Row[] => JSON.parse(JSON.stringify(rows));

// The two embedded selects the app uses.
function embed(table: string, cols: string, rows: Row[]): Row[] {
  if (table === 'routines' && cols.includes('routine_days')) {
    return rows.map((r) => ({
      ...r,
      routine_days: tables.routine_days
        .filter((d) => d.routine_id === r.id)
        .map((d) => ({
          ...d,
          routine_day_exercises: tables.routine_day_exercises
            .filter((e) => e.day_id === d.id)
            .map((e) => {
              const ex = findExercise(e.exercise_id);
              return { ...e, exercises: ex ? { name: ex.name, images: ex.images } : null };
            }),
        })),
    }));
  }
  if (table === 'workout_sessions' && cols.includes('set_logs(count)')) {
    return rows.map((r) => ({
      ...r,
      set_logs: [{ count: tables.set_logs.filter((s) => s.session_id === r.id).length }],
    }));
  }
  return rows;
}

class FakeQuery implements PromiseLike<Result> {
  private mode: 'select' | 'insert' | 'update' | 'delete' | 'upsert' = 'select';
  private cols = '*';
  private returning = false;
  private payload: Row | Row[] | null = null;
  private conflict: string[] = [];
  private filters: ((row: Row) => boolean)[] = [];
  private orders: Order[] = [];
  private max: number | null = null;
  private singleMode: 'none' | 'single' | 'maybe' = 'none';

  constructor(private table: string) {}

  select(cols = '*') {
    this.cols = cols;
    if (this.mode !== 'select') this.returning = true;
    return this;
  }
  insert(payload: Row | Row[]) {
    this.mode = 'insert';
    this.payload = payload;
    return this;
  }
  update(patch: Row) {
    this.mode = 'update';
    this.payload = patch;
    return this;
  }
  delete() {
    this.mode = 'delete';
    return this;
  }
  upsert(payload: Row | Row[], options?: { onConflict?: string }) {
    this.mode = 'upsert';
    this.payload = payload;
    this.conflict = (options?.onConflict ?? 'id').split(',').map((c) => c.trim());
    return this;
  }
  eq(col: string, value: any) {
    this.filters.push((r) => r[col] === value);
    return this;
  }
  gte(col: string, value: any) {
    this.filters.push((r) => r[col] != null && r[col] >= value);
    return this;
  }
  lte(col: string, value: any) {
    this.filters.push((r) => r[col] != null && r[col] <= value);
    return this;
  }
  ilike(col: string, pattern: string) {
    const re = likeToRegExp(pattern);
    this.filters.push((r) => typeof r[col] === 'string' && re.test(r[col]));
    return this;
  }
  contains(col: string, values: any[]) {
    this.filters.push((r) => Array.isArray(r[col]) && values.every((v) => r[col].includes(v)));
    return this;
  }
  not(col: string, op: string, value: any) {
    if (op === 'is' && value === null) this.filters.push((r) => r[col] !== null && r[col] !== undefined);
    return this;
  }
  order(col: string, options?: { ascending?: boolean; nullsFirst?: boolean }) {
    this.orders.push({ col, asc: options?.ascending ?? true, nullsFirst: options?.nullsFirst });
    return this;
  }
  limit(n: number) {
    this.max = n;
    return this;
  }
  single() {
    this.singleMode = 'single';
    return this;
  }
  maybeSingle() {
    this.singleMode = 'maybe';
    return this;
  }

  then<A = Result, B = never>(
    onfulfilled?: ((value: Result) => A | PromiseLike<A>) | null,
    onrejected?: ((reason: any) => B | PromiseLike<B>) | null
  ): PromiseLike<A | B> {
    return Promise.resolve().then(() => {
      const result = this.execute();
      if (this.mode !== 'select') persist();
      return result;
    }).then(onfulfilled, onrejected);
  }

  private done(found: Row[]): Result {
    const rows = snapshot(found);
    if (this.singleMode === 'single') {
      return rows.length === 1
        ? { data: rows[0], error: null }
        : { data: null, error: { message: 'JSON object requested, multiple (or no) rows returned', code: 'PGRST116' } };
    }
    if (this.singleMode === 'maybe') {
      if (rows.length > 1) return { data: null, error: { message: 'multiple rows returned', code: 'PGRST116' } };
      return { data: rows[0] ?? null, error: null };
    }
    return { data: rows, error: null };
  }

  private matching(): Row[] {
    const pool = this.table === 'exercises' ? allExercises() : tables[this.table];
    return pool.filter((r) => this.filters.every((f) => f(r)));
  }

  private violatesUnique(row: Row, ignore?: Row): string | null {
    for (const cols of UNIQUE[this.table] ?? []) {
      const clash = tables[this.table].some((r) => r !== ignore && cols.every((c) => r[c] === row[c]));
      if (clash) return `duplicate key value violates unique constraint on (${cols.join(', ')})`;
    }
    return null;
  }

  private execute(): Result {
    if (!tables[this.table]) return { data: null, error: { message: `unknown table ${this.table}` } };

    if (this.mode === 'select') {
      let rows = this.matching();
      for (const o of [...this.orders].reverse()) {
        // Postgres default: nulls sort last ascending, first descending.
        const nullsFirst = o.nullsFirst ?? !o.asc;
        rows = [...rows].sort((a, b) => {
          const av = a[o.col];
          const bv = b[o.col];
          if (av == null || bv == null) {
            if (av == null && bv == null) return 0;
            return (av == null ? 1 : -1) * (nullsFirst ? -1 : 1);
          }
          return compare(av, bv) * (o.asc ? 1 : -1);
        });
      }
      if (this.max !== null) rows = rows.slice(0, this.max);
      return this.done(embed(this.table, this.cols, rows));
    }

    if (this.mode === 'insert') {
      const incoming = Array.isArray(this.payload) ? this.payload : [this.payload as Row];
      const created: Row[] = [];
      for (const raw of incoming) {
        const row = withDefaults(this.table, raw);
        const problem = this.violatesUnique(row);
        if (problem) return { data: null, error: { message: problem, code: '23505' } };
        tables[this.table].push(row);
        created.push(row);
      }
      return this.returning ? this.done(created) : { data: null, error: null };
    }

    if (this.mode === 'upsert') {
      const incoming = Array.isArray(this.payload) ? this.payload : [this.payload as Row];
      const out: Row[] = [];
      for (const raw of incoming) {
        const existing = tables[this.table].find((r) => this.conflict.every((c) => r[c] === raw[c]));
        if (existing) {
          Object.assign(existing, raw);
          out.push(existing);
        } else {
          const row = withDefaults(this.table, raw);
          tables[this.table].push(row);
          out.push(row);
        }
      }
      return this.returning ? this.done(out) : { data: null, error: null };
    }

    if (this.mode === 'update') {
      const rows = this.matching();
      for (const r of rows) Object.assign(r, this.payload);
      return this.returning ? this.done(rows) : { data: null, error: null };
    }

    // delete
    const rows = this.matching();
    tables[this.table] = tables[this.table].filter((r) => !rows.includes(r));
    cascadeDelete(this.table, rows);
    return this.returning ? this.done(rows) : { data: null, error: null };
  }
}

// ----------------------------------------------------- the SQL functions
const fail = (message: string): Result => ({ data: null, error: { message } });
const ok: Result = { data: null, error: null };

function ageOn(dob: string, today: Date): number {
  const [y, m, d] = dob.split('-').map(Number);
  let age = today.getFullYear() - y;
  if (today.getMonth() + 1 < m || (today.getMonth() + 1 === m && today.getDate() < d)) age -= 1;
  return age;
}

// Writes a routine's days. A day whose id is already in the routine is updated
// in place, so the workouts logged on it stay attached to it.
function writeDays(routineId: string, days: any[]) {
  days.forEach((day, dayIndex) => {
    const fields = {
      name: day.name,
      weekday: day.weekday ?? null,
      focus: day.focus ?? null,
      cardio_finisher: day.cardio_finisher ?? null,
      sort_order: dayIndex + 1,
    };
    let dayRow = tables.routine_days.find((d) => d.routine_id === routineId && d.id === day.id);
    if (dayRow) {
      Object.assign(dayRow, fields);
      const dayId = dayRow.id;
      tables.routine_day_exercises = tables.routine_day_exercises.filter((e) => e.day_id !== dayId);
    } else {
      dayRow = withDefaults('routine_days', { routine_id: routineId, ...fields });
      tables.routine_days.push(dayRow);
    }
    const dayId = dayRow.id;

    (day.exercises ?? []).forEach((ex: any, exIndex: number) => {
      let exercise = allExercises().find((e) => e.name.toLowerCase() === String(ex.name).toLowerCase());
      if (!exercise) {
        exercise = withDefaults('exercises', { name: ex.name });
        tables.exercises.push(exercise);
      }
      tables.routine_day_exercises.push(
        withDefaults('routine_day_exercises', {
          day_id: dayId,
          exercise_id: exercise.id,
          sort_order: exIndex + 1,
          target_sets: ex.sets,
          rep_low: ex.rep_low,
          rep_high: ex.rep_high,
          rest_seconds: ex.rest_seconds ?? null,
          per_side: ex.per_side ?? false,
          phase: ex.phase,
        })
      );
    });
  });
}

function seedDefaultData(payload: any): Result {
  const profile = tables.profiles[0];
  if (profile.seeded_at) return ok;

  const routine = withDefaults('routines', { name: payload?.routine?.name ?? 'My routine', is_active: true });
  tables.routines.push(routine);

  writeDays(routine.id, payload?.routine?.days ?? []);

  (payload?.supplements ?? []).forEach((s: any, i: number) => {
    tables.supplements.push(
      withDefaults('supplements', { name: s.name, dose: s.dose ?? null, timing: s.timing ?? null, protein_g: s.protein_g ?? 0, sort_order: i + 1 })
    );
  });

  linkSupplements(tables.bedtime_items as BedtimeItem[], tables.supplements as Parameters<typeof linkSupplements>[1]);

  profile.seeded_at = now();
  return ok;
}

// Changes the routine you have when its days were edited; a different split
// becomes the new active routine and the old one is kept, switched off.
function saveRoutine(routine: any) {
  const active = tables.routines.find((r) => r.is_active);
  const ids = new Set(routine.days.map((d: any) => d.id));
  const existing = tables.routine_days.filter((d) => d.routine_id === active?.id);
  if (active && existing.some((d) => ids.has(d.id))) {
    const removed = existing.filter((d) => !ids.has(d.id));
    tables.routine_days = tables.routine_days.filter((d) => !removed.includes(d));
    cascadeDelete('routine_days', removed);
    writeDays(active.id, routine.days);
    return;
  }
  if (active) active.is_active = false;
  const next = withDefaults('routines', { name: routine.name, is_active: true });
  tables.routines.push(next);
  writeDays(next.id, routine.days);
}

// Setup, either the first time or again later. Nothing is written unless every
// answer is valid.
function saveAnswers(args: any): Result {
  const { p, weight_kg: weightKg, weight_date: weightDate } = args;
  if (weightKg !== null && !(weightKg >= 30 && weightKg <= 300)) return fail('weight must be between 30 and 300 kg');
  const age = p?.date_of_birth ? ageOn(p.date_of_birth, new Date()) : null;
  if (age === null || age < 16 || age > 90) return fail('age must be between 16 and 90');
  if (p.target_date && p.target_date <= weightDate) return fail('target date must be in the future');
  if (p.protein_target_high_g < p.protein_target_low_g) {
    return fail('new row for relation "profiles" violates check constraint "profiles_protein_range"');
  }

  Object.assign(tables.profiles[0], {
    display_name: p.display_name?.trim() || null,
    sex: p.sex,
    date_of_birth: p.date_of_birth,
    height_cm: p.height_cm,
    goal_type: p.goal_type,
    target_weight_kg: p.target_weight_kg ?? null,
    target_date: p.target_date ?? null,
    activity_level: p.activity_level,
    session_minutes: p.session_minutes,
    calorie_target: p.calorie_target,
    protein_target_low_g: p.protein_target_low_g,
    protein_target_high_g: p.protein_target_high_g,
    water_target_ml: p.water_target_ml,
    week_start: p.week_start,
    default_rest_seconds: p.default_rest_seconds,
  });

  if (weightKg !== null) {
    const existing = tables.weight_entries.find((w) => w.logged_on === weightDate);
    if (existing) existing.weight_kg = weightKg;
    else tables.weight_entries.push(withDefaults('weight_entries', { logged_on: weightDate, weight_kg: weightKg }));
  }
  return ok;
}

function redoOnboarding(args: any): Result {
  const result = saveAnswers(args);
  if (!result.error && args.seed) saveRoutine(args.seed.routine);
  return result;
}

function completeOnboarding(args: any): Result {
  const saved = saveAnswers({ ...args, weight_kg: args.weight_kg ?? NaN });
  if (saved.error) return saved;
  const seeded = seedDefaultData(args.seed);
  if (seeded.error) return seeded;
  tables.profiles[0].onboarded_at = now();
  return ok;
}

export const localClient = {
  from: (table: string) => new FakeQuery(table),
  rpc: async (name: string, args?: any): Promise<Result> => {
    if (name === 'seed_default_data') {
      const result = seedDefaultData(args?.payload);
      persist();
      return result;
    }
    if (name === 'complete_onboarding') {
      const result = completeOnboarding(args);
      persist();
      return result;
    }
    if (name === 'redo_onboarding') {
      const result = redoOnboarding(args);
      persist();
      return result;
    }
    if (name === 'delete_my_account') {
      await resetStore();
      return ok;
    }
    return fail(`unknown function ${name}`);
  },
};

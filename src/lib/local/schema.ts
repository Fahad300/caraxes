// What the app stores: the tables, what a new row holds, and which columns are
// unique together. Pure, so it is tested without a phone.
import { DEFAULT_BEDTIME } from '../bedtime';
import { DEFAULT_PLAN } from '../plan';

export type Row = Record<string, any>;
export type Tables = Record<string, Row[]>;

// A fixed single-device identity. There is no account system yet; every row
// is scoped to this id so a future sync layer can adopt it unchanged.
export const LOCAL_USER_ID = '00000000-0000-4000-8000-000000000001';

export const TABLE_NAMES = [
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
  'badge_awards',
  'exercise_settings',
  'lean_days',
  'app_counts',
  'app_errors',
] as const;

// What a table holds before anything was ever saved to it: empty, except your
// day and your bedtime list, which start from ones you can edit.
const STARTERS: Record<string, readonly object[]> = { plan_items: DEFAULT_PLAN, bedtime_items: DEFAULT_BEDTIME };
export const freshRows = (name: string): Row[] => (STARTERS[name] ?? []).map((item) => ({ ...item }));

const now = () => new Date().toISOString();

export function freshProfile(): Row {
  return {
    id: LOCAL_USER_ID,
    display_name: null,
    protein_target_low_g: 155,
    protein_target_high_g: 195,
    water_target_ml: 3000,
    seeded_at: null,
    created_at: now(),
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
    ...PROFILE_ADDED,
  };
}

// Columns the profile gained after people already had one.
export const PROFILE_ADDED: Row = {
  weight_unit: 'kg',
  ai_consent_at: null, // when you agreed to what The Flame sends
  ai_auto: true, // notes and reviews written without asking
  old_rewards: false, // badges earned under earlier rules still have to be kept
};

export function freshTables(): Tables {
  const tables: Tables = {};
  for (const name of TABLE_NAMES) tables[name] = freshRows(name);
  tables.profiles = [freshProfile()];
  return tables;
}

export const SESSION_ADDED = (): Row => ({
  planned_sets: null,
  swaps: {},
  extra_sets: {},
  rest_ends_at: null,
  rest_total: null,
  rest_alert_id: null,
  xp_fixed: null,
});
export const SET_ADDED: Row = { warmup: false, unit: 'kg' };

// Per-table column defaults.
export const DEFAULTS: Record<string, () => Row> = {
  exercises: () => ({ user_id: LOCAL_USER_ID, source: 'custom', external_id: null, primary_muscles: [], secondary_muscles: [], instructions: [], images: [], created_at: now() }),
  routines: () => ({ is_active: false, created_at: now() }),
  routine_days: () => ({ weekday: null, focus: null, cardio_finisher: null, sort_order: 0 }),
  routine_day_exercises: () => ({ sort_order: 0, rest_seconds: null, per_side: false }),
  workout_sessions: () => ({ routine_day_id: null, started_at: now(), ended_at: null, ...SESSION_ADDED() }),
  set_logs: () => ({ exercise_id: null, weight: null, reps: null, logged_at: now(), ...SET_ADDED }),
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
  badge_awards: () => ({ created_at: now() }),
  exercise_settings: () => ({ step_kg: null, load_as: null }),
  lean_days: () => ({ created_at: now() }),
  app_counts: () => ({ times: 0, total: 0 }),
  app_errors: () => ({ at: now() }),
};

// Columns that are unique together. A row with one of them empty never clashes.
export const UNIQUE: Record<string, string[][]> = {
  set_logs: [['session_id', 'exercise_id', 'set_number']],
  weight_entries: [['user_id', 'logged_on']],
  sleep_logs: [['user_id', 'logged_on']],
  supplement_logs: [['supplement_id', 'taken_on']],
  plan_changes: [['item_id', 'day']],
  bedtime_logs: [['item_id', 'day']],
  trainer_notes: [['key']],
  day_basis: [['day']],
  lift_targets: [['exercise_id']],
  journey_entries: [['day']],
  badge_awards: [['badge_id']],
  exercise_settings: [['exercise_id']],
  lean_days: [['day']],
  app_counts: [['day', 'name']],
};

export function uuid(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = Math.floor(Math.random() * 16);
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

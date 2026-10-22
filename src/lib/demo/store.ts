// In-memory tables for test mode. Nothing here is persisted: a restart (or
// leaving test mode) discards it all. DEV-ONLY, to be removed after testing.

export type Row = Record<string, any>;

export const DEMO_USER_ID = '00000000-0000-4000-8000-000000000001';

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
  'supplements',
  'supplement_logs',
] as const;

export const tables: Record<string, Row[]> = {};

function freshProfile(): Row {
  return {
    id: DEMO_USER_ID,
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
  };
}

// Back to a brand-new account: no data, not onboarded.
export function resetStore() {
  for (const name of TABLE_NAMES) tables[name] = [];
  tables.profiles = [freshProfile()];
}

resetStore();

export function uuid(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = Math.floor(Math.random() * 16);
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

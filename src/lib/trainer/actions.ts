// Carries out what you confirmed on a card, the same way the matching screen
// would, and reads the app's state the changes are checked against.
import { asSlot, cleanLog, slotOfLog } from '../meals';
import { BUILT_IN, changeFoodLog, fetchOwnFoods, fetchSavedMeals } from '../foods';
import { createSession, saveSetLog, sessionFor } from '../data';
import type { BedtimeItem } from '../bedtime';
import { eveningOf, type PlanChange, type PlanItem } from '../plan';
import { computeSleep } from '../sleep';
import { daysAgo } from '../stats';
import { supabase } from '../supabase';
import { minuteOfDay } from '../time';
import { localDateKey } from '../week';
import { asUnit } from '../units';
import { DAYS_SHOWN, type AppState, type Change } from './commands';

const LOG_COLUMNS = 'id, label, logged_on, logged_at, meal_slot, quantity_g, protein_g, carbs_g, fat_g, kcal, food_id';
const LONGEST_BACK = 14;

type Failure = { message: string } | null;

export async function must(request: PromiseLike<{ error: Failure }>) {
  const { error } = await request;
  if (error) throw new Error(error.message);
}

export async function loadAppState(now = new Date()): Promise<AppState> {
  const today = localDateKey(now);
  const recent = daysAgo(today, DAYS_SHOWN - 1);
  const back = daysAgo(today, LONGEST_BACK);
  const [ownFoods, savedMeals, food, water, weights, sleep, supplements, taken, bedtime, bedtimeLogs, plan, planChanges, workouts, profile] =
    await Promise.all([
      fetchOwnFoods(),
      fetchSavedMeals(),
      supabase.from('food_logs').select(LOG_COLUMNS).gte('logged_on', recent).order('logged_at', { ascending: false }),
      supabase.from('water_logs').select('id, logged_on, amount_ml, logged_at').gte('logged_on', recent).order('logged_at', { ascending: false }),
      supabase.from('weight_entries').select('id, logged_on, weight_kg').gte('logged_on', back),
      supabase.from('sleep_logs').select('id, logged_on, bed_time, wake_time').gte('logged_on', back),
      supabase
        .from('supplements')
        .select('id, name, dose, timing, remind_after')
        .eq('is_active', true)
        .order('sort_order', { ascending: true }),
      supabase.from('supplement_logs').select('supplement_id, taken_on').gte('taken_on', back),
      supabase
        .from('bedtime_items')
        .select('id, title, opens, supplement_id, weekdays, sort_order')
        .order('sort_order', { ascending: true }),
      supabase.from('bedtime_logs').select('item_id, day').gte('day', back),
      supabase.from('plan_items').select('id, title, kind, minute, weekdays, remind').order('minute', { ascending: true }),
      supabase.from('plan_changes').select('item_id, day, minute, status').gte('day', today),
      supabase
        .from('workout_sessions')
        .select('id, routine_day_id, ended_at, started_at, logged_on')
        .gte('logged_on', daysAgo(today, 1))
        .order('started_at', { ascending: false }),
      supabase.from('profiles').select('review_remind, review_minute, target_weight_kg, weight_unit').maybeSingle(),
    ]);
  const failed = [food, water, weights, sleep, supplements, taken, bedtime, bedtimeLogs, plan, planChanges, workouts, profile].find((r) => r.error);
  if (failed?.error) throw new Error(failed.error.message);

  // Today's, and one from before midnight that is still going.
  const current = [];
  for (const w of workouts.data ?? []) {
    if (w.logged_on === today || (w.routine_day_id && (await sessionFor(w.routine_day_id, now)) === w.id)) current.push(w);
  }
  const sets = await Promise.all(
    current.map((w) =>
      supabase
        .from('set_logs')
        .select('id, exercise_id, exercise_name, weight, reps')
        .eq('session_id', w.id)
        .order('logged_at', { ascending: true })
    )
  );

  return {
    today,
    evening: eveningOf(now).day,
    nowMinute: minuteOfDay(now),
    foods: [...ownFoods, ...BUILT_IN],
    savedMeals,
    foodLogs: (food.data ?? []).map((row) => {
      const log = cleanLog(row);
      return { ...log, day: row.logged_on, slot: slotOfLog(log) };
    }),
    water: (water.data ?? []).map((w) => ({ id: w.id, day: w.logged_on, ml: w.amount_ml })),
    weights: (weights.data ?? []).map((w) => ({ id: w.id, day: w.logged_on, kg: w.weight_kg })),
    sleep: (sleep.data ?? []).map((s) => ({
      id: s.id,
      day: s.logged_on,
      bed: minuteOfDay(new Date(s.bed_time)),
      wake: minuteOfDay(new Date(s.wake_time)),
    })),
    supplements: (supplements.data ?? []).map(({ remind_after, ...s }) => ({ ...s, after: asSlot(remind_after) })),
    taken: (taken.data ?? []).map((t) => ({ id: t.supplement_id, day: t.taken_on })),
    bedtime: (bedtime.data ?? []) as BedtimeItem[],
    bedtimeLogs: bedtimeLogs.data ?? [],
    plan: (plan.data ?? []) as PlanItem[],
    planChanges: (planChanges.data ?? []) as PlanChange[],
    workout: current.map((w) => ({ id: w.id, routineDayId: w.routine_day_id, ended: !!w.ended_at })),
    sets: sets.flatMap((s) =>
      (s.data ?? []).map((x) => ({ id: x.id, exerciseId: x.exercise_id, name: x.exercise_name, weight: x.weight ?? 0, reps: x.reps ?? 0 }))
    ),
    // Profiles saved before the trainer existed have neither setting.
    review: { remind: profile.data?.review_remind ?? true, minute: profile.data?.review_minute ?? null },
    targetWeightKg: profile.data?.target_weight_kg ?? null,
    unit: asUnit(profile.data?.weight_unit),
  };
}

const timeOn = (day: string, minute: number) => {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d, 0, minute).toISOString();
};
const clock = (minute: number) => ({ hour: Math.floor(minute / 60), minute: minute % 60 });
const MEAL_TIME = { breakfast: 11 * 60, lunch: 15 * 60, snacks: 18 * 60, dinner: 21 * 60 };
const NOON = 12 * 60;

// The row a change points at. Cards can wait for days, and it may be gone.
const ROW = {
  foodEdit: 'food_logs', foodRemove: 'food_logs', waterRemove: 'water_logs', weightRemove: 'weight_entries', sleepRemove: 'sleep_logs',
  tick: 'supplements', supplementEdit: 'supplements', supplementRemove: 'supplements', afterMeal: 'supplements',
  bedtimeTick: 'bedtime_items', bedtimeEdit: 'bedtime_items', bedtimeRemove: 'bedtime_items',
  planRemove: 'plan_items', planDay: 'plan_items', setRemove: 'set_logs', finish: 'workout_sessions',
} as const;

function rowOf(c: Change) {
  switch (c.type) {
    case 'planEdit':
      return { table: 'plan_items', id: c.from.id } as const;
    case 'sets':
    case 'start':
    case 'moveWorkout':
      return { table: 'routine_days', id: c.dayId } as const;
    case 'routine':
      if ('entryId' in c.action) return { table: 'routine_day_exercises', id: c.action.entryId } as const;
      return c.action.type === 'add' ? ({ table: 'routine_days', id: c.action.dayId } as const) : null;
    default:
      return 'id' in c ? { table: ROW[c.type], id: c.id } : null;
  }
}

// Checked for the whole card before anything is written, so a card is never
// carried out by half.
export async function checkStillThere(changes: Change[]) {
  for (const c of changes) {
    const row = rowOf(c);
    if (!row) continue;
    const { data, error } = await supabase.from(row.table).select('id').eq('id', row.id).maybeSingle();
    if (error) throw new Error(error.message);
    if (!data) throw new Error('Something on this card has changed since, so nothing was saved. Ask again.');
  }
}

async function nextOrder(table: 'supplements' | 'bedtime_items') {
  const { data } = await supabase.from(table).select('sort_order');
  return Math.max(0, ...(data ?? []).map((r) => r.sort_order)) + 1;
}

async function userId() {
  const { data } = await supabase.from('profiles').select('id').maybeSingle();
  return data?.id ?? '';
}

async function changeProfile(patch: { review_remind?: boolean; review_minute?: number | null; target_weight_kg?: number }) {
  return must(supabase.from('profiles').update(patch).eq('id', await userId()));
}

async function logSets(c: Extract<Change, { type: 'sets' }>) {
  const { data: lifts, error } = await supabase.from('routine_day_exercises').select('target_sets').eq('day_id', c.dayId);
  if (error) throw new Error(error.message);
  const plannedSets = lifts.reduce((sum, l) => sum + l.target_sets, 0);
  const sessionId =
    (await sessionFor(c.dayId)) ?? (await createSession({ dayName: c.dayName, routineDayId: c.dayId, plannedSets })).id;
  const { data: before } = await supabase
    .from('set_logs')
    .select('set_number, warmup')
    .eq('session_id', sessionId)
    .eq('exercise_id', c.exerciseId);
  const last = Math.max(0, ...(before ?? []).filter((s) => !s.warmup).map((s) => s.set_number));
  for (let i = 1; i <= c.count; i += 1) {
    await saveSetLog({ sessionId, exerciseId: c.exerciseId, exerciseName: c.name, setNumber: last + i, weight: c.weight, reps: c.reps });
  }
}

// Everything but changes to the training plan and targets, which trainer.ts
// already makes for suggestions.
export async function applyChange(c: Exclude<Change, { type: 'routine' }>, today: string): Promise<void> {
  switch (c.type) {
    case 'food':
      return must(
        supabase.from('food_logs').insert(
          c.foods.map((f) => ({
            ...f,
            meal_slot: c.slot,
            logged_on: c.day,
            ...(c.day === today ? {} : { logged_at: timeOn(c.day, MEAL_TIME[c.slot]) }),
          }))
        )
      );
    case 'foodEdit': {
      const { data, error } = await supabase.from('food_logs').select(LOG_COLUMNS).eq('id', c.id).single();
      if (error) throw new Error(error.message);
      return changeFoodLog({ log: cleanLog(data), slot: c.slot, grams: c.grams });
    }
    case 'foodRemove':
      return must(supabase.from('food_logs').delete().eq('id', c.id));
    case 'water':
      return must(
        supabase
          .from('water_logs')
          .insert({ logged_on: c.day, amount_ml: c.ml, ...(c.day === today ? {} : { logged_at: timeOn(c.day, NOON) }) })
      );
    case 'waterRemove':
      return must(supabase.from('water_logs').delete().eq('id', c.id));
    case 'weight':
      return must(
        supabase
          .from('weight_entries')
          .upsert({ user_id: await userId(), logged_on: c.day, weight_kg: c.kg }, { onConflict: 'user_id,logged_on' })
      );
    case 'weightRemove':
      return must(supabase.from('weight_entries').delete().eq('id', c.id));
    case 'sleep': {
      const { bedTime, wakeTime, durationMinutes } = computeSleep(c.day, clock(c.bed), clock(c.wake));
      return must(
        supabase
          .from('sleep_logs')
          .upsert(
            { user_id: await userId(), logged_on: c.day, bed_time: bedTime, wake_time: wakeTime, duration_minutes: durationMinutes },
            { onConflict: 'user_id,logged_on' }
          )
      );
    }
    case 'sleepRemove':
      return must(supabase.from('sleep_logs').delete().eq('id', c.id));
    case 'tick':
      return must(
        c.taken
          ? supabase.from('supplement_logs').upsert({ supplement_id: c.id, taken_on: c.day }, { onConflict: 'supplement_id,taken_on' })
          : supabase.from('supplement_logs').delete().eq('supplement_id', c.id).eq('taken_on', c.day)
      );
    case 'supplementAdd':
      return must(supabase.from('supplements').insert({ name: c.name, dose: c.dose, timing: c.timing, sort_order: await nextOrder('supplements') }));
    case 'supplementEdit':
      return must(supabase.from('supplements').update(c.to).eq('id', c.id));
    case 'supplementRemove':
      // Archived, so the days it was taken stay.
      return must(supabase.from('supplements').update({ is_active: false }).eq('id', c.id));
    case 'afterMeal':
      return must(supabase.from('supplements').update({ remind_after: c.meal }).eq('id', c.id));
    case 'bedtimeTick':
      return must(
        c.done
          ? supabase.from('bedtime_logs').upsert({ item_id: c.id, day: c.day }, { onConflict: 'item_id,day' })
          : supabase.from('bedtime_logs').delete().eq('item_id', c.id).eq('day', c.day)
      );
    case 'bedtimeAdd':
      return must(
        supabase
          .from('bedtime_items')
          .insert({ title: c.name, opens: null, supplement_id: c.supplementId, weekdays: c.weekdays, sort_order: await nextOrder('bedtime_items') })
      );
    case 'bedtimeEdit':
      return must(supabase.from('bedtime_items').update({ title: c.to.name, weekdays: c.to.weekdays }).eq('id', c.id));
    case 'bedtimeRemove':
      return must(supabase.from('bedtime_items').delete().eq('id', c.id));
    case 'planAdd':
      return must(supabase.from('plan_items').insert(c.item));
    case 'planEdit': {
      const { id, ...fields } = c.to;
      await must(supabase.from('plan_items').update(fields).eq('id', id));
      // Today follows the new usual time instead of an earlier one-off.
      if (c.to.minute === c.from.minute) return;
      return must(supabase.from('plan_changes').upsert({ item_id: id, day: today, minute: null }, { onConflict: 'item_id,day' }));
    }
    case 'planRemove':
      return must(supabase.from('plan_items').delete().eq('id', c.id));
    case 'planDay':
      return must(
        supabase.from('plan_changes').upsert(
          {
            item_id: c.id,
            day: c.day,
            ...(c.status === undefined ? {} : { status: c.status }),
            ...(c.minute === undefined ? {} : { minute: c.minute }),
          },
          { onConflict: 'item_id,day' }
        )
      );
    case 'review':
      return changeProfile({ review_remind: c.remind, review_minute: c.minute });
    case 'sets':
      return logSets(c);
    case 'setRemove':
      return must(supabase.from('set_logs').delete().eq('id', c.id));
    case 'finish':
      return must(supabase.from('workout_sessions').update({ ended_at: new Date().toISOString() }).eq('id', c.id));
    case 'moveWorkout':
      await must(supabase.from('routine_days').update({ weekday: c.weekday }).eq('id', c.dayId));
      if (c.other) await must(supabase.from('routine_days').update({ weekday: c.from }).eq('id', c.other.id));
      return;
    case 'goalWeight':
      return changeProfile({ target_weight_kg: c.kg });
    case 'start':
      return; // the card opens the workout
  }
}

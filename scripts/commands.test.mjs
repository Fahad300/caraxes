// Run with:  node --test scripts/*.test.mjs
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { test } from 'node:test';

registerHooks({
  resolve: (specifier, context, next) =>
    next(/^\.\.?\/[^.]*$/.test(specifier) ? `${specifier}.ts` : specifier, context),
});
const { changeNote, checkChanges, describeChange, isNo, isYes, spokenChanges, stateText } = await import('../src/lib/trainer/commands.ts');
const { hear } = await import('../src/lib/trainer/listening.ts');
const { chatAsk } = await import('../src/lib/trainer/prompt.ts');

const TODAY = '2026-12-24'; // a Thursday
const food = (id, name, more = {}) => ({
  id, name, category: 'protein', kcal: 143, protein: 12.6, carbs: 0.7, fat: 9.5, serving_label: null, serving_g: null, estimate: false, own: false, ...more,
});
const plan = (id, title, kind, minute, more = {}) => ({ id, title, kind, minute, weekdays: null, remind: true, ...more });
const STATE = {
  today: TODAY,
  evening: TODAY,
  nowMinute: 11 * 60,
  foods: [food('egg', 'Egg', { serving_label: '1 egg', serving_g: 50 }), food('rice', 'White rice')],
  savedMeals: [{ id: 'm', name: 'Usual breakfast', slot: 'breakfast', foods: [{ label: 'Egg', quantity_g: 100, kcal: 143, protein_g: 12.6, carbs_g: 1, fat_g: 9, food_id: 'egg' }] }],
  foodLogs: [{ id: 'log1', day: TODAY, slot: 'breakfast', label: 'Egg', quantity_g: 50, kcal: 72, protein_g: 6.3, carbs_g: 0.4, fat_g: 4.8, food_id: 'egg' }],
  water: [{ id: 'w1', day: TODAY, ml: 250 }],
  weights: [{ id: 'kg1', day: TODAY, kg: 94 }],
  sleep: [],
  supplements: [
    { id: 'vit', name: 'Vitamin D3', dose: '1000 IU', timing: null, after: null },
    { id: 'fish', name: 'Normega 1000 (Fish oil)', dose: null, timing: null, after: 'dinner' },
  ],
  taken: [],
  bedtime: [
    { id: 'b1', title: 'Vitamin', opens: null, supplement_id: 'vit', weekdays: null, sort_order: 1 },
    { id: 'b2', title: 'HairMax', opens: null, supplement_id: null, weekdays: null, sort_order: 2 },
  ],
  bedtimeLogs: [],
  plan: [plan('lunch', 'Lunch', 'meal', 900), plan('gym', 'Gym', 'workout', 1110), plan('bedlist', 'Before bed', 'bedtime', 1380)],
  planChanges: [],
  workout: [{ id: 'ses', routineDayId: 'push', ended: false }],
  sets: [{ id: 'x1', exerciseId: 'bench', name: 'Bench press', weight: 60, reps: 8 }],
  review: { remind: true, minute: null },
  targetWeightKg: 85,
};
const DATA = {
  sessions: [], sets: [], foods: [], water: [], sleep: [], weights: [], supplements: [], supplementLogs: [], kept: {},
  routine: [
    { id: 'push', name: 'Push', weekday: 4, entries: [{ id: 'p1', exerciseId: 'bench', name: 'Bench press', sets: 3, repLow: 8, repHigh: 10 }] },
    { id: 'pull', name: 'Pull', weekday: 5, entries: [{ id: 'l1', exerciseId: 'row', name: 'Seated row', sets: 3, repLow: 8, repHigh: 10 }] },
  ],
  profile: { goal: 'fat_loss', targetWeightKg: 85, targetDate: null, sessionMinutes: 90, kcal: 2200, proteinLowG: 155, proteinHighG: 195, waterMl: 3000 },
};
const run = (...raw) => checkChanges(raw, STATE, DATA, [], () => 'set');
const one = (raw) => run(raw).changes[0];
const problem = (raw) => {
  const set = run(raw);
  assert.deepEqual(set.changes, []);
  return set.problems[0];
};
const words = (raw) => {
  const { title, detail } = describeChange(one(raw), TODAY);
  return `${title}: ${detail}`;
};

test('food takes its numbers from the app’s list, not from the AI', () => {
  const change = one({ type: 'log_food', name: 'egg', servings: 2, meal: 'breakfast', kcal: 9999, proteinG: 1 });
  assert.equal(change.foods[0].quantity_g, 100);
  assert.equal(change.foods[0].kcal, 143);
  assert.equal(change.slot, 'breakfast');
  assert.equal(change.day, TODAY);
});

test('a food the app doesn’t know needs numbers that can be true', () => {
  const ok = one({ type: 'log_food', name: 'Nihari', grams: 300, kcal: 450, proteinG: 30, carbsG: 10, fatG: 32, meal: 'dinner' });
  assert.equal(ok.estimate, true);
  assert.match(words({ type: 'log_food', name: 'Nihari', grams: 300, kcal: 450, proteinG: 30, meal: 'dinner' }), /estimated/);
  assert.match(problem({ type: 'log_food', name: 'Nihari', grams: 100, kcal: 5000, proteinG: 30 }), /good numbers/);
});

test('changing and removing point at what is really logged', () => {
  assert.equal(one({ type: 'edit_food', ref: 'F1', servings: 3 }).grams, 150);
  assert.equal(one({ type: 'remove_food', ref: 'f1' }).id, 'log1');
  assert.match(problem({ type: 'remove_food', ref: 'F9' }), /couldn’t find/);
  assert.equal(one({ type: 'remove_water', ref: 'W1' }).id, 'w1');
  assert.equal(one({ type: 'remove_set', ref: 'X1' }).id, 'x1');
});

test('numbers and days out of reach are refused', () => {
  assert.ok(problem({ type: 'log_weight', kg: 9 }));
  assert.ok(problem({ type: 'log_weight', kg: 94 }));
  assert.ok(problem({ type: 'add_water', ml: 90000 }));
  assert.match(problem({ type: 'add_water', ml: 250, date: '2026-12-01' }), /last 7 days/);
  assert.match(problem({ type: 'add_water', ml: 250, date: '2026-12-25' }), /hasn’t come/);
  assert.match(problem({ type: 'add_water', ml: 250, date: '2026-02-31' }), /which day/);
  assert.match(problem({ type: 'set_target', target: 'calories', value: 400 }), /between/);
  assert.ok(problem({ type: 'set_target', target: 'constructor', value: 400 }));
  assert.ok(problem({ type: 'erase_everything' }));
});

test('reminders and times in the routine', () => {
  assert.equal(words({ type: 'edit_activity', ref: 'P2', time: '19:00' }), 'Gym: 7:00 PM instead of 6:30 PM');
  assert.equal(words({ type: 'edit_activity', ref: 'P1', remind: false }), 'Lunch: Reminder off');
  assert.match(words({ type: 'change_activity_once', ref: 'P2', date: '2026-12-25', status: 'skipped' }), /Skipped tomorrow/);
  assert.equal(one({ type: 'daily_review_reminder', remind: false }).remind, false);
});

test('the bedtime list is ticked item by item, on the supplement list where it belongs', () => {
  assert.deepEqual(one({ type: 'tick_bedtime', ref: 'B1' }), { type: 'tick', id: 'vit', name: 'Vitamin D3', day: TODAY, taken: true });
  assert.deepEqual(one({ type: 'tick_bedtime', ref: 'B2' }), { type: 'bedtimeTick', id: 'b2', name: 'HairMax', day: TODAY, done: true });
  assert.match(problem({ type: 'change_activity_once', ref: 'P3', status: 'done' }), /once its list is/);
  assert.equal(one({ type: 'add_bedtime', name: 'Fish oil' }).supplementId, 'fish');
  assert.ok(problem({ type: 'add_bedtime', name: 'hairmax' }));
  const late = checkChanges([{ type: 'tick_bedtime', ref: 'B2' }], { ...STATE, today: '2026-12-25', evening: TODAY, nowMinute: 30 }, DATA, [], () => 's');
  assert.equal(late.changes[0].day, TODAY);
});

test('a supplement can be taken after another meal', () => {
  assert.equal(one({ type: 'supplement_after_meal', ref: 'S2', meal: 'lunch' }).meal, 'lunch');
  assert.equal(one({ type: 'supplement_after_meal', ref: 'S2', meal: 'none' }).meal, null);
  assert.ok(problem({ type: 'supplement_after_meal', ref: 'S2', meal: 'dinner' }));
});

test('workouts', () => {
  assert.equal(words({ type: 'log_set', exercise: 'E1', weightKg: 62.5, reps: 8, sets: 2 }), 'Bench press: 2 sets, 62.5 kg for 8 reps');
  assert.equal(one({ type: 'start_workout' }).dayId, 'push');
  assert.equal(one({ type: 'finish_workout' }).id, 'ses');
  assert.equal(one({ type: 'move_workout_day', day: 'D1', weekdays: [5] }).other.id, 'pull');
});

test('one bad item doesn’t lose the good ones, and the same row isn’t changed twice', () => {
  const set = run({ type: 'remove_food', ref: 'F1' }, { type: 'edit_food', ref: 'F1', servings: 4 }, { type: 'log_weight' }, { type: 'add_water', ml: 250 }, { type: 'add_water', ml: 250 });
  assert.deepEqual(set.changes.map((c) => c.type), ['foodRemove', 'water', 'water']);
  assert.equal(set.problems.length, 1);
  assert.equal(checkChanges([], STATE, DATA, [], () => 's'), null);
  assert.equal(checkChanges('nonsense', STATE, DATA, [], () => 's'), null);
});

test('only a plain yes confirms', () => {
  for (const t of ['Yes', 'yes.', 'Yes, save it!', 'ok do it please', 'Haan ji', 'yeah sure']) assert.ok(isYes(t), t);
  for (const t of ['yes but make it three', 'no', 'save two eggs', 'please', '', 'yesterday', 'ok what about lunch?', 'yes?']) assert.ok(!isYes(t), t);
  for (const t of ['No', 'no thanks', 'cancel it', 'Don’t save it.', 'nahi']) assert.ok(isNo(t), t);
  for (const t of ['no, make it three', 'yes', 'thanks', 'nothing']) assert.ok(!isNo(t), t);
});

test('the card is told to the AI and read aloud in the app’s own words', () => {
  const set = run({ type: 'log_food', name: 'Egg', servings: 2, meal: 'breakfast' }, { type: 'add_water', ml: 500 });
  assert.match(changeNote(set, TODAY), /^\[Card, not confirmed yet: Egg: Breakfast/);
  assert.match(changeNote({ ...set, status: 'accepted' }, TODAY), /confirmed and saved/);
  const said = spokenChanges(set, TODAY);
  assert.match(said, /^Egg, Breakfast, 2 egg\./);
  assert.doesNotMatch(said, /kcal/);
  assert.match(said, /Should I save it\?$/);
  assert.match(spokenChanges(run({ type: 'start_workout' }), TODAY), /Should I start it\?$/);
});

test('what the AI reads names every list a change can point at', () => {
  const text = stateText(STATE);
  for (const ref of ['F1 ', 'W1 ', 'S1 ', 'B2 ', 'P3 ', 'X1 ']) assert.ok(text.includes(ref), ref);
});

test('only a spoken question asks for the words that were heard', () => {
  const ask = (turn) => chatAsk(DATA, TODAY, '11:00 AM', [turn], STATE).schema;
  assert.equal(Object.keys(ask({ role: 'user', text: '', audio: { mimeType: 'audio/m4a', base64: 'AA' } }).properties)[0], 'heard');
  assert.ok(!('heard' in ask({ role: 'user', text: 'hi' }).properties));
});

test('it knows when you have stopped talking, in a quiet room and a loud gym', () => {
  const levels = (...parts) => parts.flatMap(([db, tenths]) => Array.from({ length: tenths }, (_, i) => db + (i % 3)));
  assert.equal(hear(levels([-55, 10])), 'waiting');
  assert.equal(hear(levels([-55, 80])), 'nothing');
  assert.equal(hear(levels([-55, 5], [-20, 20])), 'speaking');
  assert.equal(hear(levels([-55, 5], [-20, 20], [-54, 8], [-20, 10])), 'speaking');
  assert.equal(hear(levels([-55, 5], [-20, 20], [-54, 18])), 'finished');
  assert.equal(hear(levels([-32, 5], [-12, 20], [-31, 18])), 'finished');
  assert.equal(hear(levels([-160, 1], [-55, 5], [-20, 1], [-55, 30])), 'waiting');
  assert.equal(hear(levels([-160, 3], [-50, 80])), 'nothing');
});

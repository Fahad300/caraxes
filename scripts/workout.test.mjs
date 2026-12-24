// Run with:  npm test
// A workout as it is really done: past midnight, corrected, and cut off.
import assert from 'node:assert/strict';
import { afterEach, mock, test } from 'node:test';

import { newPhone, startApp } from './support/phone.mjs';

afterEach(() => mock.timers.reset());
const clock = (...at) => {
  mock.timers.reset();
  mock.timers.enable({ apis: ['Date'], now: new Date(2026, 11, ...at) });
};

async function open() {
  const load = startApp();
  const store = await load('local/store');
  await store.hydrateStore();
  return { store, supabase: (await load('supabase')).supabase, data: await load('data'), logs: await load('logs') };
}
const set = (sessionId, setNumber, patch = {}) => ({ sessionId, exerciseId: 'bench', exerciseName: 'Bench press', setNumber, weight: 80, reps: 8, ...patch });

test('from 23:50 to 00:30 is one workout, one clock, on the day it began', async () => {
  newPhone();
  clock(23, 23, 50);
  const app = await open();
  const session = await app.data.createSession({ dayName: 'Push', routineDayId: 'd1', plannedSets: 3 });
  await app.data.saveSetLog(set(session.id, 1));
  clock(24, 0, 30);
  assert.equal(await app.data.sessionFor('d1'), session.id);
  await app.data.saveSetLog(set(session.id, 2));
  const { sessions, sets } = await app.logs.readWorkouts();
  assert.equal(sessions.length, 1);
  assert.equal(sessions[0].dateKey, '2026-12-23');
  assert.deepEqual(sets.map((s) => s.dateKey), ['2026-12-23', '2026-12-23']);
  // The app is closed by the phone and opened again: still the same one.
  await app.store.flush();
  assert.equal(await (await open()).data.sessionFor('d1'), session.id);
  // The next evening is a new one.
  clock(24, 18);
  assert.equal(await app.data.sessionFor('d1'), null);
});

test('correcting a set changes it in place, so a force-quit never loses it', async () => {
  newPhone();
  clock(23, 18);
  const app = await open();
  const { id } = await app.data.createSession({ dayName: 'Push', routineDayId: 'd1' });
  await app.data.saveSetLog(set(id, 1));
  await app.store.flush();
  const before = app.store.tables.set_logs[0];
  // Tapped to correct, then the app is gone: nothing was taken out.
  const later = await open();
  assert.deepEqual(later.store.tables.set_logs, [before]);
  // Corrected: the same record with the new numbers and its own time.
  clock(23, 18, 5);
  await later.data.saveSetLog(set(id, 1, { weight: 82.5 }));
  await later.store.flush();
  const [now, ...more] = (await open()).store.tables.set_logs;
  assert.equal(more.length, 0);
  assert.deepEqual([now.id, now.weight, now.logged_at], [before.id, 82.5, before.logged_at]);
});

test('a double tap is one set', async () => {
  newPhone();
  const app = await open();
  const { id } = await app.data.createSession({ dayName: 'Push', routineDayId: 'd1' });
  await Promise.all([app.data.saveSetLog(set(id, 1)), app.data.saveSetLog(set(id, 1))]);
  assert.equal(app.store.tables.set_logs.length, 1);
});

test('warm-ups are kept but count for nothing', async () => {
  newPhone();
  const app = await open();
  const { id } = await app.data.createSession({ dayName: 'Push', routineDayId: 'd1', plannedSets: 1 });
  await app.data.saveSetLog(set(id, 100, { weight: 40, warmup: true }));
  await app.data.saveSetLog(set(id, 1));
  const { sessions, sets } = await app.logs.readWorkouts();
  assert.deepEqual([sessions[0].sets, sets.length, sets[0].weight], [1, 1, 80]);
  assert.equal(app.store.tables.set_logs.length, 2);
});

test('a day’s totals follow every change', async () => {
  newPhone();
  const app = await open();
  const totals = async () => (await app.logs.readDayTotals())['2026-12-23'] ?? {};
  await app.supabase.from('food_logs').insert({ label: 'Eggs', logged_on: '2026-12-23', protein_g: 20 });
  assert.equal((await totals()).proteinG, 20);
  await app.supabase.from('food_logs').update({ protein_g: 30 }).eq('label', 'Eggs');
  assert.equal((await totals()).proteinG, 30);
  await app.supabase.from('food_logs').update({ logged_on: '2026-12-22' }).eq('label', 'Eggs');
  assert.equal((await totals()).proteinG, undefined);
  await app.supabase.from('food_logs').delete().eq('label', 'Eggs');
  assert.deepEqual(await app.logs.readDayTotals(), {});
});

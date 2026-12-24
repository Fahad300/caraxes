// Run with:  npm test
// Your data: moving it over from earlier versions, saving, and damage.
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { test } from 'node:test';

import { fileAt, files, newPhone, sql, startApp } from './support/phone.mjs';

const USER = '00000000-0000-4000-8000-000000000001';

// What the app before this one had on the phone: everything in one record.
const oldData = () => ({
  profiles: [{ id: USER, display_name: 'Sam', protein_target_low_g: 170, protein_target_high_g: 190, water_target_ml: 3300, onboarded_at: '2026-10-01T08:00:00Z', seeded_at: '2026-10-01T08:00:00Z' }],
  exercises: [],
  routines: [{ id: 'r1', name: 'Mine', is_active: true }],
  routine_days: [{ id: 'd1', routine_id: 'r1', name: 'Push', focus: 'Push', weekday: 1, sort_order: 1 }],
  routine_day_exercises: [],
  workout_sessions: [{ id: 's1', routine_day_id: 'd1', day_name: 'Push', logged_on: '2026-12-21', started_at: '2026-12-21T17:00:00Z', ended_at: '2026-12-21T18:00:00Z' }],
  set_logs: [
    { id: 'a', session_id: 's1', exercise_id: 'e1', exercise_name: 'Bench press', set_number: 1, weight: 80, reps: 8, logged_at: '2026-12-21T17:05:00.000Z' },
    { id: 'b', session_id: 's1', exercise_id: 'e1', exercise_name: 'Bench press', set_number: 1, weight: 80, reps: 8, logged_at: '2026-12-21T17:05:01.000Z' }, // a double tap
    { id: 'c', session_id: 's1', exercise_id: 'e1', exercise_name: 'Bench press', set_number: 1, weight: 85, reps: 6, logged_at: '2026-12-21T17:09:00.000Z' },
  ],
  supplements: [{ id: 'd3', name: 'Vitamin D3', is_active: true, sort_order: 1 }],
  supplement_logs: [{ id: 'sl', supplement_id: 'd3', taken_on: '2026-12-21' }],
  bedtime_items: [{ id: 'mine', title: 'Read', opens: null, supplement_id: null, weekdays: null, sort_order: 1 }],
  bedtime_logs: [{ id: 'bl', item_id: 'mine', day: '2026-12-21' }],
  food_logs: [{ id: 'f1', label: 'Eggs', logged_on: '2026-12-21', logged_at: '2026-12-21T08:00:00Z', protein_g: 20 }],
});

function putOldData(data = oldData()) {
  const db = sql();
  db.exec('CREATE TABLE kv (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL)');
  db.prepare('INSERT INTO kv VALUES (?, ?)').run('tables', typeof data === 'string' ? data : JSON.stringify(data));
  db.close();
}

async function open() {
  const load = startApp();
  const store = await load('local/store');
  await store.hydrateStore();
  const { supabase } = await load('supabase');
  return { load, store, supabase };
}
const waterLogs = async ({ supabase }) => (await supabase.from('water_logs').select('amount_ml')).data.map((w) => w.amount_ml);
const drink = ({ supabase }, amount_ml) => supabase.from('water_logs').insert({ amount_ml, logged_on: '2026-12-24' });

test('data from the version before moves over whole, and what was yours stays yours', async () => {
  newPhone();
  putOldData();
  const { store } = await open();
  const t = store.tables;
  assert.equal(t.profiles[0].display_name, 'Sam');
  assert.equal(t.profiles[0].weight_unit, 'kg');
  assert.equal(t.profiles[0].old_rewards, true);
  assert.deepEqual(t.bedtime_items.map((i) => i.title), ['Read']);
  assert.deepEqual(t.supplements.map((s) => s.name), ['Vitamin D3']);
  assert.deepEqual([t.supplement_logs.length, t.bedtime_logs.length, t.food_logs.length], [1, 1, 1]);
  // The double tap is one set; the other one gets the next number.
  assert.deepEqual(t.set_logs.map((s) => [s.id, s.set_number, s.weight]), [['a', 1, 80], ['c', 2, 85]]);
  // It keeps the XP it was worth.
  assert.equal(t.workout_sessions[0].xp_fixed, 20);
  // The old record is still there, and a copy was made before anything moved.
  assert.equal(JSON.parse(sql().prepare('SELECT value FROM kv').get().value).set_logs.length, 3);
  assert.equal(sql('caraxes-copies.db').prepare("SELECT count(*) n FROM copies WHERE kind = 'upgrade'").get().n, 1);

  // Opened again it is the same, and isn't moved a second time.
  const again = await open();
  assert.deepEqual(again.store.tables, t);
});

test('a phone that is full during the move leaves the old data alone, and the next start finishes it', async () => {
  const phone = newPhone();
  putOldData();
  phone.full = true;
  await assert.rejects(open());
  assert.equal(JSON.parse(sql().prepare('SELECT value FROM kv').get().value).set_logs.length, 3);
  phone.full = false;
  assert.equal((await open()).store.tables.set_logs.length, 2);
});

test('what you log is there after a force-quit', async () => {
  newPhone();
  const app = await open();
  await drink(app, 500);
  await app.store.flush();
  await app.supabase.from('water_logs').insert({ amount_ml: 250, logged_on: '2026-12-24' });
  await new Promise((r) => setTimeout(r, 30)); // nobody asked for it to be saved
  assert.deepEqual(await waterLogs(await open()), [500, 250]);
});

test('a save that fails says so, and is written later', async () => {
  const phone = newPhone();
  const app = await open();
  await app.store.flush();
  const seen = [];
  app.store.onSaveState(() => seen.push(app.store.saveState()));
  phone.full = true;
  await drink(app, 500);
  await app.store.flush();
  assert.equal(app.store.saveState(), 'failing');
  await drink(app, 250); // still usable meanwhile
  phone.full = false;
  await new Promise((r) => setTimeout(r, 1300)); // tried again by itself
  assert.deepEqual(seen, ['failing', 'saved']);
  assert.deepEqual(await waterLogs(await open()), [500, 250]);
});

test('one damaged row comes back from the last copy, the rest is untouched', async () => {
  newPhone();
  const app = await open();
  await drink(app, 500);
  await app.store.flush();
  const [row] = app.store.tables.water_logs;
  sql('caraxes-copies.db').exec('DELETE FROM copies');
  await app.store.dailyCopy();
  await drink(app, 300); // after the copy
  await app.store.flush();
  sql().prepare('UPDATE water_logs SET data = ? WHERE id = ?').run('{"amount_ml":5', row.id);

  const next = await open();
  assert.deepEqual((await waterLogs(next)).sort(), [300, 500]);
  const told = next.store.takeRecovery();
  assert.equal(told.lost, 0);
  assert.ok(told.from);
  assert.equal(next.store.takeRecovery(), null); // said once
  assert.equal((await open()).store.takeRecovery(), null); // and mended for good
});

test('a damaged file opens on the last good copy and is kept aside', async () => {
  newPhone();
  const app = await open();
  await drink(app, 500);
  await app.store.flush();
  sql('caraxes-copies.db').exec('DELETE FROM copies');
  await app.store.dailyCopy();
  writeFileSync(fileAt('caraxes.db'), 'this was a database once, before something went very wrong with it');
  const next = await open();
  assert.deepEqual(await waterLogs(next), [500]);
  assert.ok(next.store.takeRecovery().from);
  assert.ok(files().some((f) => f.startsWith('damaged-')));
  await drink(next, 100);
  await next.store.flush();
  assert.deepEqual(await waterLogs(await open()), [500, 100]);
});

test('damage without a copy stops and asks, and never overwrites', async () => {
  newPhone();
  putOldData('{"profiles":[{"id"');
  const load = startApp();
  const store = await load('local/store');
  await assert.rejects(store.hydrateStore(), (e) => e.damage === 'damaged' && e.copy === null);
  assert.equal(sql().prepare('SELECT value FROM kv').get().value, '{"profiles":[{"id"');
  await store.startEmpty('damaged');
  assert.equal(store.tables.profiles.length, 1);
  assert.ok(files().some((f) => f.startsWith('damaged-')));
});

test('data from a newer version isn’t touched', async () => {
  newPhone();
  await (await open()).store.flush();
  sql().exec('PRAGMA user_version = 999');
  await assert.rejects(open(), (e) => e.damage === 'newer');
  assert.equal(sql().prepare('PRAGMA user_version').get().user_version, 999);
});

test('erasing everything also erases the copies', async () => {
  newPhone();
  putOldData();
  const app = await open();
  await app.supabase.rpc('delete_my_account');
  const copies = sql('caraxes-copies.db').prepare('SELECT count(*) n FROM copies').get().n;
  assert.equal(copies, 0);
  assert.equal(sql().prepare('SELECT count(*) n FROM kv').get().n, 0);
  assert.equal((await open()).store.tables.set_logs.length, 0);
});

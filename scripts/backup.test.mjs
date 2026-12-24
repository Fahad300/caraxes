// Run with:  npm test
// The gate of the first release: a wiped phone gets everything back.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { newPhone, startApp } from './support/phone.mjs';

async function open() {
  const load = startApp();
  const store = await load('local/store');
  await store.hydrateStore();
  return { store, supabase: (await load('supabase')).supabase, backup: await load('backup/backup') };
}

async function fill({ supabase }, phone) {
  const { data: s } = await supabase.from('workout_sessions').insert({ day_name: 'Push', logged_on: '2026-12-23' }).select('id').single();
  await supabase.from('set_logs').insert([1, 2, 3].map((n) => ({ session_id: s.id, exercise_id: 'e', exercise_name: 'Bench — “flat” 🐉', set_number: n, weight: 80, reps: 8 })));
  await supabase.from('journey_entries').insert({ day: '2026-12-23', photos: ['front-1.jpg', 'side-2.jpg'] });
  await supabase.from('profiles').update({ photo: 'me.jpg', display_name: 'Sam' }).eq('id', '00000000-0000-4000-8000-000000000001');
  for (const name of ['front-1.jpg', 'side-2.jpg', 'me.jpg']) phone.photos.set(name, `jpeg of ${name}`.repeat(200));
}

test('a wiped phone restores every set, log and photo', async () => {
  let phone = newPhone();
  const app = await open();
  await fill(app, phone);
  await app.backup.exportBackup();
  const file = phone.shared;
  const before = structuredClone(app.store.tables);
  const photos = new Map(phone.photos);
  assert.ok(!file.includes('gemini') && file.split('\n').length > 10);

  phone = newPhone(); // wiped
  const fresh = await open();
  phone.picked = file;
  const restored = await fresh.backup.importBackup();
  assert.equal(restored.photos, 3);
  assert.deepEqual(fresh.store.tables, before);
  assert.deepEqual(phone.photos, photos);
  assert.deepEqual((await open()).store.tables, before); // and after a restart
});

test('half a file, or something else, changes nothing', async () => {
  const phone = newPhone();
  const app = await open();
  await fill(app, phone);
  await app.backup.exportBackup();
  const file = phone.shared.replaceAll('front-1.jpg', 'other-9.jpg');
  const before = structuredClone(app.store.tables);
  const photos = new Map(phone.photos);
  for (const bad of [file.slice(0, file.length - 40), file.slice(0, file.length / 2), 'Dear diary', '{"a":1}', '', file.replace('"version":', '"version":99')]) {
    phone.picked = bad;
    await assert.rejects(app.backup.importBackup(), /backup|newer/i);
    assert.deepEqual(app.store.tables, before);
    assert.deepEqual(phone.photos, photos);
  }
  phone.picked = null; // closed the picker
  assert.equal(await app.backup.importBackup(), null);
});

test('an import that can’t be written leaves what you had, and what was waiting is still saved', async () => {
  const phone = newPhone();
  const app = await open();
  await fill(app, phone);
  await app.backup.exportBackup();
  await app.supabase.from('water_logs').insert({ amount_ml: 700, logged_on: '2026-12-24' });
  phone.picked = phone.shared;
  phone.full = true;
  await assert.rejects(app.backup.importBackup());
  assert.equal(app.store.tables.water_logs.length, 1);
  phone.full = false;
  await app.store.flush();
  const next = await open();
  assert.equal(next.store.tables.water_logs.length, 1);
  assert.equal(next.store.tables.set_logs.length, 3);
});

test('a photo name can’t reach outside the photo folder', async () => {
  const { isPhotoName } = await startApp()('backup/format');
  assert.ok(isPhotoName('mh2k-9fj3k2la.jpg'));
  for (const name of ['../caraxes.db', '/etc/x.jpg', 'a/b.jpg', 'x.png', '..jpg', null]) assert.ok(!isPhotoName(name), String(name));
});

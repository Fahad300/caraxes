// Run with:  node --test scripts/
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { test } from 'node:test';

// The app's imports leave out ".ts", which Node needs.
registerHooks({
  resolve: (specifier, context, next) =>
    next(/^\.\.?\/[^.]*$/.test(specifier) ? `${specifier}.ts` : specifier, context),
});
const { SPLITS, addDay, moveDay } = await import('../src/lib/splits.ts');
const { PROGRAM, shortFocus } = await import('../src/lib/program.ts');

const catalog = JSON.parse(readFileSync(new URL('../src/data/exercise-catalog.json', import.meta.url), 'utf8'));
const metaSource = readFileSync(new URL('../src/lib/exerciseMeta.ts', import.meta.url), 'utf8').toLowerCase();

test('every split has one workout per weekday, in order, with sound targets', () => {
  for (const split of SPLITS) {
    const days = split.build();
    const weekdays = days.map((d) => d.weekday);
    assert.deepEqual(weekdays, [...new Set(weekdays)].sort(), split.id);
    for (const day of days) {
      assert.equal(new Set(day.exercises.map((e) => e.name)).size, day.exercises.length, `${split.id} ${day.name}`);
      for (const e of day.exercises) assert.ok(e.sets > 0 && e.repLow <= e.repHigh, e.name);
    }
  }
});

test('every exercise outside the original program is known to the library', () => {
  const names = new Set(catalog.map((e) => e.name.toLowerCase()));
  for (const split of SPLITS.filter((s) => s.id !== 'upper-lower-5'))
    for (const e of split.build().flatMap((d) => d.exercises)) {
      const name = e.name.toLowerCase();
      assert.ok(names.has(name) || metaSource.includes(`'${name}':`), e.name);
    }
});

test('the original program is copied unchanged', () => {
  const days = SPLITS.find((s) => s.id === 'upper-lower-5').build();
  assert.deepEqual(days.map((d) => d.exercises.map((e) => e.name)), PROGRAM.map((d) => d.exercises.map((e) => e.name)));
});

test('program days have short names, and saved long ones become them', () => {
  for (const d of PROGRAM) assert.ok(d.focus.split(' ').length <= 3, d.focus);
  assert.equal(shortFocus('Lower B - Hinge/Hamstring + Glute-dominant'), PROGRAM[3].focus);
  assert.equal(shortFocus('Full Body - 2nd exposure (chest, back, delts, biceps, triceps, core)'), PROGRAM[4].focus);
  // What you typed yourself stays as it is.
  assert.equal(shortFocus('My very own long leg day name'), 'My very own long leg day name');
  assert.equal(shortFocus(null), null);
});

test('moving onto a taken weekday trades places', () => {
  const days = SPLITS.find((s) => s.id === 'ppl-3').build();
  const moved = moveDay(days, days[0].key, 3);
  assert.deepEqual(moved.map((d) => [d.weekday, d.name]), [[1, 'Pull'], [3, 'Push'], [5, 'Legs']]);
});

test('adding a day takes the first free weekday and stops at seven', () => {
  let days = SPLITS.find((s) => s.id === 'custom').build();
  days = addDay(days);
  assert.deepEqual(days.map((d) => d.weekday), [1, 2, 3, 5]);
  for (let i = 0; i < 5; i += 1) days = addDay(days);
  assert.equal(days.length, 7);
});

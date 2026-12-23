// Run with:  node --test scripts/*.test.mjs
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { test } from 'node:test';

registerHooks({
  resolve: (specifier, context, next) =>
    next(/^\.\.?\/[^.]*$/.test(specifier) ? `${specifier}.ts` : specifier, context),
});
const { dayScore, liftChange } = await import('../src/lib/score.ts');

const lift = (exerciseId, sets = 3) => ({ exerciseId, name: exerciseId, sets, repLow: 8, repHigh: 10 });
const PUSH = { id: 'push', name: 'Push', lifts: [lift('bench'), lift('fly')] };
const BASIS = { scheduled: PUSH, proteinG: 150, kcal: 2000, waterMl: 3000, supplements: 2 };
const set = (exerciseId, weight, reps) => ({ exerciseId, name: exerciseId, weight, reps });
const sets = (id, weight, reps, n = 3) => Array.from({ length: n }, () => set(id, weight, reps));
const PERFECT = {
  planned: PUSH,
  sets: [...sets('bench', 60, 8), ...sets('fly', 20, 10)],
  before: {},
  meals: 3,
  proteinG: 160,
  kcal: 1950,
  waterMl: 3200,
  sleepMinutes: 480,
  supplementsTaken: 2,
};
const log = (patch) => ({ ...PERFECT, ...patch });
const part = (score, key) => score.parts.find((p) => p.key === key);

test('a day that meets everything scores 100', () => {
  const s = dayScore(BASIS, PERFECT);
  assert.equal(s.score, 100);
  assert.deepEqual(s.parts.map((p) => p.max), [40, 25, 15, 15, 5]);
});

test('an empty training day scores 0, and the parts always add up', () => {
  const empty = log({ sets: [], meals: 0, proteinG: 0, kcal: null, waterMl: 0, sleepMinutes: null, supplementsTaken: 0 });
  assert.equal(dayScore(BASIS, empty).score, 0);
  for (const reps of [5, 8, 12]) for (const waterMl of [0, 777, 2999]) {
    const s = dayScore(BASIS, log({ sets: sets('bench', 60, reps), waterMl }));
    assert.equal(s.parts.reduce((a, p) => a + p.points, 0), s.score);
    assert.equal(s.parts.reduce((a, p) => a + p.max, 0), 100);
  }
});

test('a rest day leaves training out and can still reach 100', () => {
  const s = dayScore({ ...BASIS, scheduled: null }, log({ planned: null, sets: [] }));
  assert.equal(s.score, 100);
  assert.ok(s.restDay && !part(s, 'training'));
  assert.equal(s.parts.reduce((a, p) => a + p.max, 0), 100);
});

test('training without a plan that day counts for you', () => {
  const s = dayScore({ ...BASIS, scheduled: null }, log({ planned: null }));
  assert.equal(part(s, 'training').points, part(s, 'training').max);
});

test('no targets and no supplements never divides by zero', () => {
  const s = dayScore({ scheduled: null, proteinG: null, kcal: null, waterMl: null, supplements: 0 }, log({ planned: null, sets: [] }));
  assert.deepEqual(s.parts.map((p) => [p.key, p.max]), [['sleep', 100]]);
});

test('swapping an exercise costs nothing, leaving one out does', () => {
  const swapped = dayScore(BASIS, log({ sets: [...sets('bench', 60, 8), ...sets('cable', 15, 10)] }));
  assert.equal(part(swapped, 'training').points, 40);
  const half = dayScore(BASIS, log({ sets: sets('bench', 60, 8) }));
  assert.equal(part(half, 'training').points, 20);
  assert.equal(part(half, 'training').note, '3 of 6 sets');
});

test('performance compares with recent sessions', () => {
  assert.ok(Math.abs(liftChange(sets('bench', 66, 8), [sets('bench', 60, 8)]) - 1.1) < 1e-9);
  assert.equal(liftChange(sets('pullup', 0, 10), [sets('pullup', 0, 8)]), 1.25);
  assert.equal(liftChange(sets('pullup', 10, 5), [sets('pullup', 0, 8)]), null);
  assert.equal(liftChange(sets('bench', 60, 8), []), null);

  const before = { bench: [sets('bench', 60, 8)], fly: [sets('fly', 20, 10)] };
  const up = dayScore(BASIS, log({ before, sets: [...sets('bench', 62.5, 8), ...sets('fly', 20, 10)] }));
  assert.equal(part(up, 'training').note, '6 of 6 sets, 1 lift up');
  assert.equal(part(up, 'training').points, 40);
  const down = dayScore(BASIS, log({ before, sets: [...sets('bench', 45, 6), ...sets('fly', 15, 6)] }));
  assert.ok(part(down, 'training').points < 30);
});

test('eating far over is off target too, and food without calories is judged on protein', () => {
  assert.ok(part(dayScore(BASIS, log({ kcal: 3200 })), 'food').points < 25);
  assert.equal(part(dayScore(BASIS, log({ kcal: null })), 'food').points, 25);
});

test('short and very long sleep lose points', () => {
  const points = (sleepMinutes) => part(dayScore(BASIS, log({ sleepMinutes })), 'sleep').points;
  assert.deepEqual([null, 240, 330, 420, 540].map(points), [0, 0, 8, 15, 15]);
  assert.ok(points(660) < 15 && points(660) > 8);
});

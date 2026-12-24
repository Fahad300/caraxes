// Run with:  npm test
import assert from 'node:assert/strict';
import { test } from 'node:test';

const U = await import('../src/lib/units.ts');

test('what you type is what you see again, in either unit', () => {
  for (let lb = 1; lb <= 700; lb += 0.5) assert.equal(U.fromKg(U.toKg(lb, 'lb'), 'lb'), lb);
  for (let kg = 0.25; kg <= 320; kg += 0.25) assert.equal(U.fromKg(U.toKg(kg, 'kg'), 'kg'), kg);
  assert.equal(U.weightText(U.toKg(225, 'lb'), 'lb'), '225 lb');
  assert.equal(U.bodyWeight(U.bodyKg(185.4, 'lb'), 'lb'), '185.4');
});

test('small steps on light lifts, big ones on heavy ones, or your own', () => {
  assert.equal(U.stepFor('kg', 100, 'barbell', null), 2.5);
  assert.equal(U.stepFor('kg', 10, 'dumbbell', null), 1);
  assert.equal(U.stepFor('lb', 100, 'barbell', null), 5);
  assert.equal(U.stepFor('kg', 100, 'barbell', 5), 5);
  assert.equal(U.stepFor('lb', 100, 'barbell', U.toKg(10, 'lb')), 10);
});

test('heavier after a full session, easier after a long break', () => {
  const plan = { sets: 3, repHigh: 10 };
  const last = (reps, daysAgo) => ({ daysAgo, sets: reps.map((r) => ({ weight: 80, reps: r })) });
  assert.deepEqual(U.adviceFor(last([10, 10, 10], 7), plan, 'kg', 2.5), { kind: 'heavier', weight: 82.5 });
  assert.equal(U.adviceFor(last([10, 10, 9], 7), plan, 'kg', 2.5), null);
  assert.equal(U.adviceFor(last([10, 10], 7), plan, 'kg', 2.5), null); // a set was left out
  assert.deepEqual(U.adviceFor(last([10, 10, 10], 20), plan, 'kg', 2.5), { kind: 'easier', weight: 72.5, days: 20 });
  const inKg = { daysAgo: 7, sets: [10, 10, 10].map((reps) => ({ weight: 62.5, reps })) }; // 137.8 lb
  assert.deepEqual(U.adviceFor(inKg, plan, 'lb', 5), { kind: 'heavier', weight: 142.5 });
  assert.equal(U.adviceFor(null, plan, 'kg', 2.5), null);
});

test('a slip of the thumb is asked about, a normal set isn’t', () => {
  assert.match(U.doubtAbout({ kg: 800, reps: 8 }, 80, 'kg'), /far above your best of 80 kg/);
  assert.match(U.doubtAbout({ kg: 80, reps: 88 }, 80, 'kg'), /88 reps/);
  assert.equal(U.doubtAbout({ kg: 90, reps: 8 }, 80, 'kg'), null);
  assert.equal(U.doubtAbout({ kg: 12, reps: 8 }, 6, 'kg'), null); // small weights double easily
  assert.equal(U.doubtAbout({ kg: 100, reps: 8 }, 0, 'kg'), null);
});

test('a weight The Flame worked out lands on a round number of your unit', () => {
  assert.equal(U.weightText(U.snapKg(102.06, 'lb', 0.25), 'lb'), '225 lb');
  assert.equal(U.snapKg(82.4, 'kg', 0.25), 82.5);
});

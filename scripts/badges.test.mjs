// Run with:  node --test scripts/
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { test } from 'node:test';

// The app's imports leave out ".ts", which Node needs.
registerHooks({
  resolve: (specifier, context, next) =>
    next(/^\.\.?\/[^.]*$/.test(specifier) ? `${specifier}.ts` : specifier, context),
});
const { BADGE_GROUPS, badges, earnedOn, isEarned } = await import('../src/lib/badges.ts');

const TARGETS = { proteinG: 170, waterMl: 3300, weightKg: 85 };
const EMPTY = { sets: [], proteinByDay: {}, waterByDay: {}, weights: [], sleepDays: [], sleepMinutesByDay: {}, supplementDays: [], sessions: [], targetsByDay: {} };
const earned = (patch) => new Set(badges({ ...EMPTY, ...patch }, TARGETS).filter(isEarned).map((b) => b.id));
const day = (n) => new Date(Date.UTC(2026, 8, 7 + n)).toISOString().slice(0, 10); // day 0 is a Monday
const days = (count) => Array.from({ length: count }, (_, i) => day(i));
const set = (dateKey, patch = {}) => ({
  exerciseKey: 'bench', exerciseName: 'Bench press', muscle: 'Chest', sessionId: dateKey, dateKey,
  loggedAt: `${dateKey}T10:00:00Z`, weight: 60, reps: 8, ...patch,
});

test('ids are unique file names and every badge has a group', () => {
  const all = badges(EMPTY, TARGETS);
  assert.equal(new Set(all.map((b) => b.id)).size, all.length);
  for (const b of all) {
    assert.match(b.id, /^[a-z0-9-]+$/);
    assert.ok(BADGE_GROUPS.includes(b.group) && b.need > 0, b.id);
  }
});

test('nothing is earned before anything is logged, with or without targets', () => {
  assert.equal(earned({}).size, 0);
  assert.equal(badges(EMPTY, { proteinG: null, waterMl: null }).filter(isEarned).length, 0);
});

test('protein and water count days on target, in a row and in total', () => {
  const water = Object.fromEntries(days(7).map((d) => [d, 3300]));
  assert.deepEqual([...earned({ waterByDay: water })].sort(), ['streak-7', 'water', 'water-1']);
  const short = { ...water, [day(3)]: 3299 };
  assert.ok(!earned({ waterByDay: short }).has('water'));
  assert.ok(earned({ proteinByDay: { [day(0)]: 170 } }).has('protein-1'));
});

test('steady weeks need three training days in each, with no week missed', () => {
  const week = (w) => [0, 2, 4].map((d) => set(day(w * 7 + d)));
  assert.ok(earned({ sets: [0, 1, 2, 3].flatMap(week) }).has('weeks-4'));
  assert.ok(!earned({ sets: [0, 1, 2, 4].flatMap(week) }).has('weeks-4'));
});

test('the target weight is measured from the first weigh-in, down or up', () => {
  const weights = (...kg) => kg.map((k, i) => ({ dateKey: day(i), kg: k }));
  assert.ok(earned({ weights: weights(97, 91) }).has('goal-half'));
  assert.ok(!earned({ weights: weights(97, 91) }).has('goal'));
  assert.ok(earned({ weights: weights(97, 85, 88) }).has('goal'));
  assert.ok(earned({ weights: weights(75, 85) }).has('goal'));
  assert.ok(!earned({ weights: weights(97, 99) }).has('goal-half'));
});

test('a perfect day needs training, protein, water and sleep together', () => {
  const full = {
    sets: [set(day(0))], proteinByDay: { [day(0)]: 180 }, waterByDay: { [day(0)]: 3500 },
    sleepDays: [day(0)], sleepMinutesByDay: { [day(0)]: 430 },
  };
  assert.ok(earned(full).has('perfect-1'));
  assert.ok(!earned({ ...full, sleepDays: [day(1)] }).has('perfect-1'));
});

test('a badge is dated to the day it was completed, not to later logs', () => {
  const water = Object.fromEntries(days(40).map((d) => [d, 3300]));
  const on = (id, patch) => earnedOn(id, { ...EMPTY, ...patch }, TARGETS);
  assert.equal(on('water-1', { waterByDay: water }), day(0));
  assert.equal(on('water', { waterByDay: water }), day(6));
  assert.equal(on('water-30', { waterByDay: water }), day(29));
  assert.equal(on('water-50-days', { waterByDay: water }), null);
  assert.equal(on('workouts-10', { sets: days(15).map((d) => set(d)) }), day(9));
  // Weight that comes back later doesn't take the badge or its date away.
  const weights = [97, 91, 96].map((kg, i) => ({ dateKey: day(i), kg }));
  assert.equal(on('goal-half', { weights }), day(1));
});

test('new badges wait in line, each once, and only fresh ones', async () => {
  const shown = [];
  const react = `export const useSyncExternalStore = (_, read) => read();`;
  registerHooks({
    resolve: (specifier, context, next) =>
      specifier === 'react' ? { url: `data:text/javascript,${encodeURIComponent(react)}`, shortCircuit: true } : next(specifier, context),
  });
  const party = await import('../src/lib/badgeParty.ts');
  party.celebrate(['water-1', 'perfect-1']);
  party.celebrate(['water-1', 'hundred']);
  while (party.useParty().length) {
    shown.push(party.useParty()[0]);
    party.partyDone();
  }
  assert.deepEqual(shown, ['water-1', 'perfect-1', 'hundred']);
  assert.equal(party.isFresh('2026-12-24', '2026-12-25'), true); // logged just before midnight
  assert.equal(party.isFresh('2026-12-20', '2026-12-25'), false);
});

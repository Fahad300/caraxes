// Run with:  npm test
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { test } from 'node:test';

registerHooks({
  resolve: (specifier, context, next) =>
    next(/^\.\.?\/[^.]*$/.test(specifier) ? `${specifier}.ts` : specifier, context),
});
const { summaryOf } = await import('../src/lib/usageSummary.ts');
const { repeatsFor } = await import('../src/lib/meals.ts');
const { badges, isEarned, withAwards } = await import('../src/lib/badges.ts');

const TODAY = '2026-12-24';

test('the counts become a few readable lines', () => {
  const c = (name, times, total = 0, day = TODAY) => ({ name, times, total, day });
  const session = (sets, plannedSets, dateKey = TODAY) => ({ id: 'x', dateKey, routineDayId: 'd', name: 'Push', ended: true, sets, plannedSets, fixedXp: null });
  const rows = summaryOf(
    [c('set:as-filled', 3), c('set:edited', 1), c('meal:repeat', 2, 8), c('reminder:meal', 4), c('flame:answered', 5), c('flame:quota', 1), c('open:/', 9), c('open:/', 90, 0, '2026-01-01')],
    [session(15, 15), session(4, 15), session(15, 15, '2026-01-01')],
    TODAY
  );
  const value = (label) => rows.find((r) => r.label === label)?.value;
  assert.equal(value('Workouts finished as planned'), '1 of 2');
  assert.equal(value('Sets logged without changing a number'), '75%');
  assert.equal(value('Logging food by the same again'), '4 s, 2 times');
  assert.equal(value('Reminders you tapped'), 'meals 4');
  assert.equal(value('The Flame couldn’t'), 'free use ran out 1');
  assert.equal(value('Screens you open most'), 'Home 9');
  assert.ok(summaryOf([], [], TODAY).length > 0);
});

test('an empty meal offers yesterday’s, and your usual when that is something else', () => {
  let n = 0;
  const log = (day, label, slot = 'breakfast') => ({
    id: String((n += 1)), logged_on: day, label, meal_slot: slot, logged_at: `${day}T06:00:00Z`, quantity_g: null, protein_g: 20, carbs_g: null, fat_g: null, kcal: null, food_id: null,
  });
  const oats = ['2026-12-20', '2026-12-21', '2026-12-22'].flatMap((d) => [log(d, 'Oats'), log(d, 'Milk')]);
  const names = (list) => list.map((r) => [r.kind, r.foods.map((f) => f.label).join('+')]);
  assert.deepEqual(names(repeatsFor([...oats, log('2026-12-23', 'Eggs')], 'breakfast', TODAY)), [['yesterday', 'Eggs'], ['usual', 'Oats+Milk']]);
  assert.deepEqual(names(repeatsFor([...oats, log('2026-12-23', 'Milk'), log('2026-12-23', 'Oats')], 'breakfast', TODAY)), [['yesterday', 'Milk+Oats']]);
  assert.deepEqual(repeatsFor([log('2026-12-23', 'Curry', 'dinner'), log(TODAY, 'Eggs')], 'breakfast', TODAY), []);
});

test('a badge that was kept stays, whatever the targets become', () => {
  const h = {
    sets: [], sessions: [], proteinByDay: { '2026-12-23': 160 }, waterByDay: {}, weights: [], sleepDays: [], sleepMinutesByDay: {}, supplementDays: [], targetsByDay: {},
  };
  const has = (proteinG, awards = {}) => isEarned(withAwards(badges(h, { proteinG, waterMl: 3000 }), awards).find((b) => b.id === 'protein-1'));
  assert.ok(has(155));
  assert.ok(!has(200));
  assert.ok(has(200, { 'protein-1': '2026-12-23' }));
});

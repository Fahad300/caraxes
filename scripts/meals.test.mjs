// Run with:  node --test scripts/*.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { test } from 'node:test';

// The app's imports leave out ".ts", which Node needs.
registerHooks({
  resolve: (specifier, context, next) =>
    next(/^\.\.?\/[^.]*$/.test(specifier) ? `${specifier}.ts` : specifier, context),
});
const { cleanLog, foodByItem, slotOfItem, slotOfLog, totalsOf } = await import('../src/lib/meals.ts');
const { DEFAULT_PLAN, dayProgress, nextEntry, planFor, upcomingReminders } = await import('../src/lib/plan.ts');
const { FOOD_GROUPS, groupFor, kcalFrom, nutrients, searchFoods } = await import('../src/lib/foodSearch.ts');

const DAY = '2026-12-24';
const at = (hour, minute = 0) => new Date(2026, 11, 24, hour, minute).toISOString();
const log = (patch = {}) => ({
  id: 'l1', label: 'Egg, boiled', logged_at: at(11, 5), meal_slot: 'breakfast', quantity_g: 100,
  protein_g: 12.6, carbs_g: 1.1, fat_g: 10.6, kcal: 155, food_id: 'food:egg-boiled', ...patch,
});
const plan = (logs, changes = [], items = DEFAULT_PLAN) => ({ items, changes, workouts: {}, eaten: { day: DAY, logs } });
const entry = (p, id) => planFor(p, DAY, 4).find((e) => e.item.id === id);

test('logging breakfast ticks breakfast in the routine, whenever it is logged, and nothing else', () => {
  const p = plan([log({ logged_at: at(21, 40) })]);
  assert.equal(entry(p, 'plan-breakfast').status, 'done');
  assert.deepEqual(entry(p, 'plan-breakfast').food, { count: 1, kcal: 155, protein: 13, carbs: 1, fat: 11, partial: false });
  assert.equal(entry(p, 'plan-lunch').status, null);
  assert.equal(entry(p, 'plan-dinner').status, null);
  assert.equal(dayProgress(planFor(p, DAY, 4)).done, 1);
  assert.equal(nextEntry(planFor(p, DAY, 4), 11 * 60).item.id, 'plan-water-1');
});

test('taking the food out opens the meal again; a tick without food stays and says so', () => {
  assert.equal(entry(plan([]), 'plan-breakfast').status, null);
  const ticked = entry(plan([], [{ item_id: 'plan-breakfast', day: DAY, minute: null, status: 'done' }]), 'plan-breakfast');
  assert.equal(ticked.status, 'done');
  assert.equal(ticked.food, null);
});

test('today’s food says nothing about other days', () => {
  assert.equal(planFor(plan([log()]), '2026-12-25', 5).find((e) => e.item.id === 'plan-breakfast').status, null);
});

test('a meal already eaten is not reminded about', () => {
  const ids = (p) => upcomingReminders(p, new Date(2026, 11, 24, 10, 0)).filter((r) => r.day === DAY).map((r) => r.title);
  const reminding = DEFAULT_PLAN.map((i) => ({ ...i, remind: true }));
  assert.ok(ids(plan([], [], reminding)).includes('Breakfast, 11:00 AM'));
  assert.ok(!ids(plan([log({ logged_at: at(9, 50) })], [], reminding)).includes('Breakfast, 11:00 AM'));
  assert.equal(upcomingReminders(plan([], [], reminding), new Date(2026, 11, 24, 10, 0))[0].slot, 'breakfast');
});

test('food logged before meals had names finds its meal by its name, then by the clock', () => {
  const old = (label, hour) => cleanLog({ id: 'x', label, logged_at: at(hour), quantity_g: null, protein_g: 20, kcal: null, food_id: null });
  assert.equal(old('Eggs', 11).carbs_g, null);
  assert.equal(slotOfLog(old('Eggs', 11)), 'breakfast');
  assert.equal(slotOfLog(old('Breakfast', 15)), 'breakfast');
  assert.equal(slotOfLog(old('Rice', 15)), 'lunch');
  assert.equal(slotOfLog(old('Shake', 21)), 'snacks');
  assert.equal(slotOfLog(old('Curry', 22)), 'dinner');
  assert.equal(slotOfLog(old('Curry', 1)), 'dinner');
});

test('planned meals are known by name, or by time when renamed', () => {
  assert.equal(slotOfItem({ title: 'Late lunch', minute: 20 * 60 }), 'lunch');
  assert.equal(slotOfItem({ title: 'Meal 3', minute: 21 * 60 }), 'dinner');
});

test('two snacks in a day each get the food nearest in time', () => {
  const meals = [{ id: 'a', slot: 'snacks', minute: 13 * 60 }, { id: 'b', slot: 'snacks', minute: 19 * 60 }];
  const shared = foodByItem(meals, [log({ id: '1', meal_slot: 'snacks', logged_at: at(13, 20) })]);
  assert.deepEqual([...shared.keys()], ['a']);
});

test('totals say when some numbers are missing', () => {
  const t = totalsOf([log(), log({ kcal: null, carbs_g: null })]);
  assert.equal(t.kcal, 155);
  assert.ok(t.partial);
});

// ------------------------------------------------------------------- search
const foods = JSON.parse(readFileSync(new URL('../src/data/food-catalog.json', import.meta.url), 'utf8')).map((f) => ({
  own: false, basic: false, estimate: false, ...f,
}));
const names = (query, group = 'all', list = foods) => searchFoods(list, query, group).map((f) => f.name);

test('search matches the start of words, in any order, and local names', () => {
  assert.equal(names('chick br')[0], 'Chicken breast, cooked');
  assert.deepEqual(names('breast chicken'), names('chicken breast'));
  assert.ok(names('anda').includes('Egg, boiled'));
  assert.ok(names('chawal').includes('White rice, cooked'));
  assert.equal(names('EGG')[0].startsWith('Egg'), true);
  assert.deepEqual(names('zzz'), []);
});

test('groups narrow the list, and your own foods come first', () => {
  for (const g of FOOD_GROUPS) assert.ok(names('', g).length >= 30, g);
  assert.ok(!names('', 'protein').includes('White rice, cooked'));
  const mine = { ...foods[0], id: 'mine', name: 'Zinger egg', search: '', own: true };
  assert.equal(names('egg', 'all', [...foods, mine])[0], 'Zinger egg');
});

test('everyday foods come first, before and after typing', () => {
  assert.deepEqual(names('').slice(0, 4), ['Egg, boiled', 'Egg, fried', 'Omelette, plain', 'Chicken curry']);
  const top = { egg: 'Egg, boiled', chicken: 'Chicken curry', rice: 'White rice, cooked', fish: 'Fish curry', curry: 'Chicken curry', cappuccino: 'Cappuccino, no sugar' };
  for (const [typed, first] of Object.entries(top)) assert.equal(names(typed)[0], first, typed);
  for (const g of FOOD_GROUPS) assert.ok(searchFoods(foods, '', g).slice(0, 5).every((f) => f.basic), g);
});

test('misspellings still find the food, without noise when the spelling is right', () => {
  const slips = { cappachino: 'Cappuccino, no sugar', capuccino: 'Cappuccino, no sugar', cappucino: 'Cappuccino, no sugar', chiken: 'Chicken curry', chikcen: 'Chicken curry', 'chiken bryani': 'Chicken biryani', tomatoe: 'Tomato', bananna: 'Banana', omlette: 'Omelette, plain', yoghurt: 'Yogurt, whole milk' };
  for (const [typed, first] of Object.entries(slips)) assert.equal(names(typed)[0], first, typed);
  assert.ok(names('fish').every((n) => /fish|salmon|tuna|tilapia|cod|carp|mackerel|sardines/i.test(n)));
  assert.ok(names('rice').every((n) => !/rusk|raisin/i.test(n)));
  assert.deepEqual(names('egx'), []);
});

test('every built-in food holds together', () => {
  assert.equal(new Set(foods.map((f) => f.id)).size, foods.length);
  for (const f of foods) {
    assert.ok(FOOD_GROUPS.includes(f.group), f.name);
    assert.ok(f.serving_g > 0 && f.serving_label, f.name);
    assert.ok(f.protein + f.carbs + f.fat <= 101, f.name);
    const off = Math.abs(kcalFrom(f) - f.kcal);
    assert.ok(off < Math.max(25, f.kcal * 0.18), `${f.name}: ${f.kcal} but ${kcalFrom(f)}`);
  }
});

test('amounts scale, unknown stays unknown', () => {
  assert.deepEqual(nutrients({ kcal: 155, protein: 12.6, carbs: 1.1, fat: null }, 50), { kcal: 78, protein: 6.3, carbs: 0.6, fat: null });
});

test('a new food gets a sensible group', () => {
  assert.equal(groupFor({ kcal: 165, protein: 31, carbs: 0, fat: 3.6 }), 'protein');
  assert.equal(groupFor({ kcal: 130, protein: 2.7, carbs: 28, fat: 0.3 }), 'carbs');
  assert.equal(groupFor({ kcal: 579, protein: 21, carbs: 21, fat: 50 }), 'fat');
  assert.equal(groupFor({ kcal: 200, protein: 5, carbs: null, fat: null }), null);
});

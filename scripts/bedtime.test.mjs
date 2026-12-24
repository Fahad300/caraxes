// Run with:  node --test scripts/
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { test } from 'node:test';

// The app's imports leave out ".ts", which Node needs.
registerHooks({
  resolve: (specifier, context, next) =>
    next(/^\.\.?\/[^.]*$/.test(specifier) ? `${specifier}.ts` : specifier, context),
});
const { DEFAULT_BEDTIME, linkSupplements, listText, shortName } = await import('../src/lib/bedtime.ts');
const { DEFAULT_PLAN, eveningOf, planFor, upcomingReminders } = await import('../src/lib/plan.ts');

const WED = '2026-12-23';
const SUPPLEMENTS = [
  { id: 'whey', name: 'Whey protein', remind_after: null },
  { id: 'd3', name: 'Sunny 5000 (Vitamin D3)', remind_after: null },
  { id: 'fish', name: 'Marine 1000 (Fish oil)', remind_after: 'dinner' },
];
const item = (id, title, sort_order, patch = {}) => ({ id: `bedtime-${id}`, title, opens: null, supplement_id: null, weekdays: null, sort_order, ...patch });
const LIST = [
  item('flame', 'The Flame’s report', 1, { opens: 'flame' }),
  item('vitamin', 'Vitamin', 2, { supplement_id: 'd3' }),
  item('stretch', 'Stretch', 3),
  item('face-cream', 'Face cream', 4),
];
const REMINDING = DEFAULT_PLAN.map((i) => ({ ...i, remind: true }));
const plan = ({ logs = [], taken = [], supplements = SUPPLEMENTS, ...patch } = {}) => ({
  items: REMINDING,
  changes: [],
  workouts: {},
  bedtime: LIST,
  ticks: { logs, supplements, taken: taken.map((id) => ({ supplement_id: id, taken_on: WED })) },
  ...patch,
});
const tick = (...ids) => ids.map((id) => ({ item_id: `bedtime-${id}`, day: WED }));
const at = (hour, minute = 0) => new Date(2026, 11, 23, hour, minute);
const dinner = (hour, minute = 0) => ({
  day: WED,
  logs: [{ id: 'f', label: 'Fish', logged_at: at(hour, minute).toISOString(), meal_slot: 'dinner', quantity_g: null, protein_g: 30, carbs_g: null, fat_g: null, kcal: null, food_id: null }],
});
const today = (p, now = at(14), options) => upcomingReminders(p, now, options).filter((r) => r.day === WED);
const clock = (r) => r && `${r.at.getHours()}:${String(r.at.getMinutes()).padStart(2, '0')}`;
const fishOil = (p, now) => today(p, now).find((r) => r.title.startsWith('Fish oil'));
const bedtime = (p) => planFor(p, WED, 3).find((e) => e.item.kind === 'bedtime');

test('the list is done once everything on it is ticked, the vitamin on the supplement list', () => {
  assert.deepEqual(bedtime(plan()).checklist, { done: 0, total: 4 });
  const almost = plan({ logs: tick('flame', 'stretch', 'face-cream') });
  assert.equal(bedtime(almost).status, null);
  assert.equal(bedtime(plan({ logs: tick('flame', 'stretch', 'face-cream'), taken: ['d3'] })).status, 'done');
});

test('a supplement that left your list is ticked here instead', () => {
  const p = plan({ logs: tick('flame', 'vitamin', 'stretch', 'face-cream'), supplements: [] });
  assert.equal(bedtime(p).status, 'done');
});

test('days per item, and no reminder on a day with nothing to do', () => {
  const p = plan({ bedtime: [{ ...LIST[2], weekdays: [1, 5] }] });
  assert.equal(bedtime(p), undefined);
  assert.ok(!today(p).some((r) => r.kind === 'bedtime'));
  assert.ok(upcomingReminders(p, at(14)).some((r) => r.kind === 'bedtime' && r.at.getDay() === 5));
});

test('one reminder before bed names what is left and brings the report', () => {
  const review = { minute: null, done: {} };
  const all = today(plan({ logs: tick('stretch') }), at(14), { review });
  const [r, ...more] = all.filter((x) => x.kind === 'bedtime' || x.kind === 'review');
  assert.equal(more.length, 0);
  assert.equal(clock(r), '23:00');
  assert.equal(r.body, 'The Flame’s report, Vitamin and Face cream.');
  // The report keeps its own reminder at a time you set, or when it isn't on the list.
  assert.ok(today(plan(), at(14), { review: { minute: 21 * 60, done: {} } }).some((x) => x.kind === 'review'));
  assert.ok(today(plan({ bedtime: LIST.slice(1) }), at(14), { review }).some((x) => x.kind === 'review'));
  // And when the list itself is muted.
  const muted = REMINDING.map((i) => (i.kind === 'bedtime' ? { ...i, remind: false } : i));
  assert.ok(today(plan({ items: muted }), at(14), { review }).some((x) => x.kind === 'review'));
});

test('fish oil: ten minutes after dinner is logged', () => {
  assert.equal(clock(fishOil(plan({ eaten: dinner(21, 40) }), at(21, 41))), '21:50');
  assert.equal(today(plan({ eaten: dinner(21, 40) }), at(21, 41)).filter((r) => r.title.startsWith('Fish oil')).length, 1);
  // Dinner entered in the afternoon isn't eaten yet.
  assert.equal(clock(fishOil(plan({ eaten: dinner(15) }), at(15, 1))), '21:40');
  // Something logged after midnight belongs to the night before.
  assert.equal(clock(fishOil(plan({ eaten: dinner(0, 20) }))), '22:30');
});

test('fish oil: an hour after dinner’s time when dinner isn’t logged, also when it moved', () => {
  assert.equal(clock(fishOil(plan())), '22:30');
  const moved = plan({ changes: [{ item_id: 'plan-dinner', day: WED, minute: 20 * 60, status: null }] });
  assert.equal(clock(fishOil(moved)), '21:00');
  assert.equal(clock(fishOil(plan({ items: REMINDING.filter((i) => i.id !== 'plan-dinner') }))), '22:30');
});

test('no fish oil reminder once it is taken, but tomorrow again', () => {
  const p = plan({ taken: ['fish'] });
  assert.equal(fishOil(p), undefined);
  assert.equal(upcomingReminders(p, at(14)).find((r) => r.title.startsWith('Fish oil')).at.getDate(), 24);
});

test('the supplements reminder leaves out what has its own, and stops when the rest is taken', () => {
  const general = (p) => today(p).find((r) => r.title.startsWith('Supplements'));
  assert.equal(general(plan()).body, 'Whey protein.');
  assert.equal(general(plan({ taken: ['whey'] })), undefined);
  assert.ok(general(plan({ supplements: [] })));
});

test('past midnight it is still the evening before', () => {
  assert.deepEqual(eveningOf(new Date(2026, 11, 24, 0, 30)), { day: WED, weekday: 3 });
  assert.equal(eveningOf(at(22)).day, WED);
  const late = plan({ items: REMINDING.map((i) => (i.kind === 'bedtime' ? { ...i, minute: 15 } : i)) });
  const r = today(late).find((x) => x.kind === 'bedtime');
  assert.equal(r.at.getDate(), 24);
});

test('the starting list ties itself to your supplements once', () => {
  const items = LIST.map((i) => ({ ...i, supplement_id: null }));
  const mine = [
    { id: 'old', name: 'Vitamin C', is_active: false },
    { id: 'd3', name: 'Sunny 5000 (Vitamin D3)', is_active: true },
    { id: 'fish', name: 'Marine 1000 (Fish oil)', is_active: true },
  ];
  linkSupplements(items, mine);
  assert.equal(items[1].supplement_id, 'd3');
  assert.equal(mine[2].remind_after, 'dinner');
  // The list everyone starts with has nothing personal on it.
  assert.deepEqual(DEFAULT_BEDTIME.map((i) => i.id), ['bedtime-flame']);
});

test('names read well', () => {
  assert.equal(shortName('Marine 1000 (Fish oil)'), 'Fish oil');
  assert.equal(shortName('Zinc (15 mg)'), 'Zinc (15 mg)');
  assert.equal(listText(['A', 'B', 'C']), 'A, B and C');
});

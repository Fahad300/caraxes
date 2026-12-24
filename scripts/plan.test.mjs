// Run with:  node --test scripts/
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { test } from 'node:test';

// The app's imports leave out ".ts", which Node needs.
registerHooks({
  resolve: (specifier, context, next) =>
    next(/^\.\.?\/[^.]*$/.test(specifier) ? `${specifier}.ts` : specifier, context),
});
const { DEFAULT_PLAN, dayProgress, nextEntry, planFor, pushBack, reviewMinute, untilText, upcomingReminders } = await import('../src/lib/plan.ts');
const { formatTime } = await import('../src/lib/time.ts');

const WED = '2026-12-23';
const plan = (patch = {}) => ({ items: DEFAULT_PLAN, changes: [], workouts: { 1: 'Push', 3: 'Pull', 5: 'Legs' }, ...patch });
const change = (patch) => ({ item_id: 'plan-gym', day: WED, minute: null, status: null, ...patch });
const titles = (entries) => entries.map((e) => `${formatTime(e.minute)} ${e.item.title}`);

test('clock times read the way you say them', () => {
  assert.deepEqual([0, 660, 720, 1110, 1435].map(formatTime), ['12:00 AM', '11:00 AM', '12:00 PM', '6:30 PM', '11:55 PM']);
});

test('the day is in time order and the gym is there on training days only', () => {
  assert.ok(titles(planFor(plan(), WED, 3)).includes('6:30 PM Gym'));
  assert.equal(planFor(plan(), WED, 3).find((e) => e.item.kind === 'workout').note, 'Pull');
  assert.ok(!planFor(plan(), '2026-12-24', 4).some((e) => e.item.kind === 'workout'));
});

test('moving one day leaves the others alone and re-sorts that day', () => {
  const moved = plan({ changes: [change({ minute: 22 * 60 })] });
  const today = planFor(moved, WED, 3);
  assert.equal(today.at(-3).item.id, 'plan-gym');
  assert.ok(today.at(-3).moved);
  assert.equal(planFor(moved, '2026-12-25', 5).find((e) => e.item.id === 'plan-gym').minute, 18 * 60 + 30);
});

test('next skips what is done or long past', () => {
  const entries = planFor(plan({ changes: [change({ item_id: 'plan-lunch', status: 'done' })] }), WED, 3);
  assert.equal(nextEntry(entries, 14 * 60).item.id, 'plan-water-2');
  assert.equal(nextEntry(entries, 18 * 60 + 40).item.id, 'plan-gym');
  assert.equal(nextEntry(entries, 19 * 60 + 30).item.id, 'plan-supplements');
  assert.equal(untilText(1110, 1110), 'Now');
  assert.equal(untilText(1110, 1000), 'in 1 h 50 min');
});

test('reminders cover the coming week, without what is past, done, skipped or muted', () => {
  const now = new Date(2026, 11, 23, 14, 0);
  const all = upcomingReminders(plan(), now);
  assert.ok(all.every((r) => r.at > now));
  // From the start only the gym, dinner and bedtime remind you.
  assert.deepEqual([...new Set(all.map((r) => r.kind))].sort(), ['bedtime', 'meal', 'workout']);
  assert.equal(all[0].title, 'Gym, 6:30 PM');
  const every = upcomingReminders(plan({ items: DEFAULT_PLAN.map((i) => ({ ...i, remind: true })) }), now);
  assert.equal(every[0].title, 'Lunch, 3:00 PM');
  assert.equal(all.filter((r) => r.kind === 'workout').length, 3);
  assert.equal(all.find((r) => r.kind === 'workout').at.getHours(), 18);
  assert.ok(all.length <= 56);

  const skipped = upcomingReminders(plan({ changes: [change({ status: 'skipped' })] }), now);
  assert.equal(skipped.filter((r) => r.kind === 'workout').length, 2);
  const muted = plan({ items: DEFAULT_PLAN.map((i) => ({ ...i, remind: false })) });
  assert.equal(upcomingReminders(muted, now).length, 0);
});

test('a one-off move changes that reminder only', () => {
  const now = new Date(2026, 11, 23, 14, 0);
  const [first, second] = upcomingReminders(plan({ changes: [change({ minute: 1200 })] }), now).filter((r) => r.kind === 'workout');
  assert.deepEqual([first.at.getHours(), second.at.getHours()], [20, 18]);
});

test('pushing back stops before midnight', () => assert.equal(pushBack(23 * 60 + 30, 60), 23 * 60 + 55));

test('skipping takes an activity off the ring, so the day can still close', () => {
  const day = (changes) => dayProgress(planFor(plan({ changes }), WED, 3));
  assert.deepEqual(day([]), { done: 0, total: 9 });
  assert.deepEqual(day([change({ status: 'done' }), change({ item_id: 'plan-lunch', status: 'skipped' })]), { done: 1, total: 8 });
  assert.deepEqual(day(DEFAULT_PLAN.map((i, n) => change({ item_id: i.id, status: n ? 'done' : 'skipped' }))), { done: 8, total: 8 });
});

test('the day ends half an hour before bed, or when you say', () => {
  assert.equal(formatTime(reviewMinute(plan(), WED, null)), '11:00 PM');
  assert.equal(reviewMinute(plan(), WED, 21 * 60), 21 * 60);
  assert.equal(reviewMinute(plan(), WED, 30), 24 * 60 + 30); // 12:30 AM is still that day
  const lateBed = plan({ items: DEFAULT_PLAN.map((i) => (i.kind === 'sleep' ? { ...i, minute: 60 } : i)) });
  assert.equal(reviewMinute(lateBed, WED, null), 24 * 60 + 30);
  assert.equal(formatTime(reviewMinute(plan({ items: [] }), WED, null)), '10:30 PM');
});

test('one review reminder a day, about the day it closes', () => {
  const now = new Date(2026, 11, 23, 14, 0);
  const reviews = (review, at = now) => upcomingReminders(plan(), at, { review }).filter((r) => r.kind === 'review');
  const all = reviews({ minute: null, done: {} });
  assert.equal(all[0].day, WED);
  assert.equal(all[0].at.getHours(), 23);
  assert.ok(all.length >= 6);
  assert.equal(reviews(null).length, 0);
  assert.ok(upcomingReminders(plan(), now, { review: { minute: null, done: {} } }).length <= 56);

  // Just after midnight, a 12:30 AM review is about the day before.
  const night = reviews({ minute: 30, done: {} }, new Date(2026, 11, 24, 0, 10));
  assert.equal(night[0].day, WED);
  assert.equal(night[0].at.getDate(), 24);

  // Reviewed this evening: no reminder. Peeked at lunch: still reminded.
  const evening = new Date(2026, 11, 23, 22, 0);
  assert.notEqual(reviews({ minute: null, done: { [WED]: evening.toISOString() } }, evening)[0].day, WED);
  assert.equal(reviews({ minute: null, done: { [WED]: now.toISOString() } })[0].day, WED);
});

// Run with:  node --test scripts/
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { test } from 'node:test';

// The app's imports leave out ".ts", which Node needs.
registerHooks({
  resolve: (specifier, context, next) =>
    next(/^\.\.?\/[^.]*$/.test(specifier) ? `${specifier}.ts` : specifier, context),
});
const { DEFAULT_PLAN, nextEntry, planFor, pushBack, reviewMinute, sunPath, untilText, upcomingReminders } = await import('../src/lib/plan.ts');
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
  assert.equal(today.at(-2).item.id, 'plan-gym');
  assert.ok(today.at(-2).moved);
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
  assert.equal(all[0].title, 'Lunch, 3:00 PM');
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

test('the sun path keeps activities in order, apart and off the horizon', () => {
  const entries = planFor(plan(), WED, 3);
  const { start, end, at } = sunPath(entries, 0, 0.1);
  assert.deepEqual([start, end], [10 * 60, 24 * 60]);
  for (let i = 1; i < at.length; i += 1) assert.ok(at[i] - at[i - 1] > 0.0999, `gap ${i}`);
  assert.ok(at[0] >= 0.079 && at.at(-1) <= 0.921);

  const crowd = Array.from({ length: 20 }, () => ({ ...entries[0], minute: 700 }));
  const packed = sunPath(crowd, 700, 0.1).at;
  assert.ok(packed.every((p) => p >= 0.079 && p <= 0.921));
});

test('now sits between what was and what is still to come', () => {
  const entries = planFor(plan(), WED, 3);
  const now = (minute) => sunPath(entries, minute, 0.1).now;
  const { at } = sunPath(entries, 0, 0.1);
  entries.forEach((e, i) => {
    assert.ok(now(e.minute - 1) < at[i] && Math.abs(now(e.minute) - at[i]) < 1e-9, e.item.title);
  });
  assert.equal(now(5 * 60), 0);
  assert.equal(sunPath([], 5 * 60, 0.1).now, 0);
  assert.ok(now(23 * 60 + 59) > at.at(-1));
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

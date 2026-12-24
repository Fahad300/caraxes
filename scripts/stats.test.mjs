// Run with:  node --test scripts/
import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  currentStreak, estimatedOneRepMax, levelFor, longestRun, longestStreak, mondayKey, muscleLoad,
  personalRecords, strengthTrend, totalXp, weeklyVolume, workoutXp,
} from '../src/lib/stats.ts';

const TODAY = '2026-12-22'; // a Tuesday
const set = (dateKey, weight, reps, extra = {}) => ({
  exerciseKey: 'bench', exerciseName: 'Bench press', muscle: 'Chest', sessionId: dateKey,
  dateKey, loggedAt: `${dateKey}T10:00:00Z`, weight, reps, ...extra,
});
const history = (patch) => ({ sets: [], proteinByDay: {}, waterByDay: {}, weights: [], sleepDays: [], sleepMinutesByDay: {}, supplementDays: [], sessions: [], targetsByDay: {}, ...patch });

test('weeks start on Monday, across month and year ends', () => {
  assert.equal(mondayKey(TODAY), '2026-12-21');
  assert.equal(mondayKey('2026-12-20'), '2026-12-14');
  assert.equal(mondayKey('2027-01-01'), '2026-12-28');
});

test('Epley: 100 kg x 6 is 120; a single is itself; bodyweight has no estimate', () => {
  assert.equal(estimatedOneRepMax(100, 6), 120);
  assert.equal(estimatedOneRepMax(100, 1), 100);
  assert.equal(estimatedOneRepMax(0, 12), 0);
});

test('a first session sets a mark; only a later session beats it', () => {
  const first = personalRecords([set('2026-12-01', 80, 8), set('2026-12-01', 85, 8)]);
  assert.deepEqual([first[0].weight, first[0].improved], [85, false]);
  const later = personalRecords([set('2026-12-01', 80, 8), set('2026-12-08', 80, 9), set('2026-12-15', 60, 8)]);
  assert.deepEqual([later[0].weight, later[0].reps, later[0].dateKey, later[0].improved], [80, 9, '2026-12-08', true]);
});

test('bodyweight records rank by reps', () => {
  const [r] = personalRecords([set('2026-12-01', 0, 10), set('2026-12-08', 0, 14)]);
  assert.deepEqual([r.reps, r.improved], [14, true]);
});

test('strength trend keeps the best set per day and respects the range', () => {
  const sets = [set('2026-10-01', 200, 1), set('2026-12-08', 100, 6), set('2026-12-08', 90, 6), set('2026-12-15', 105, 6)];
  assert.deepEqual(strengthTrend(sets, 'bench', '2026-11-22').map((p) => [p.dateKey, Math.round(p.value)]), [
    ['2026-12-08', 120], ['2026-12-15', 126],
  ]);
});

test('weekly volume includes empty weeks', () => {
  const v = weeklyVolume([set('2026-12-07', 50, 10), set('2026-12-22', 100, 5)], TODAY, 3);
  assert.deepEqual(v, [
    { dateKey: '2026-12-07', value: 500 }, { dateKey: '2026-12-14', value: 0 }, { dateKey: '2026-12-21', value: 500 },
  ]);
});

test('muscle load is the last seven days including today', () => {
  assert.deepEqual(muscleLoad([set('2026-12-15', 1, 1), set('2026-12-16', 1, 1), set(TODAY, 1, 1)], TODAY), { Chest: 2 });
});

test('today extends a streak but does not break it', () => {
  assert.equal(currentStreak(new Set(['2026-12-20', '2026-12-21']), TODAY), 2);
  assert.equal(currentStreak(new Set(['2026-12-20', '2026-12-21', TODAY]), TODAY), 3);
  assert.equal(currentStreak(new Set(['2026-12-20']), TODAY), 1); // one missed day is forgiven
  assert.equal(currentStreak(new Set(['2026-12-19']), TODAY), 0); // two in a row are not
  assert.equal(longestRun(['2026-12-31', '2027-01-01', '2026-12-28']), 2);
});

test('levels cost 300, then 400, then 500', () => {
  assert.deepEqual(levelFor(0), { level: 1, rank: 'Egg', into: 0, needed: 300 });
  assert.equal(levelFor(299).level, 1);
  assert.deepEqual(levelFor(300), { level: 2, rank: 'Hatchling', into: 0, needed: 400 });
  assert.deepEqual(levelFor(750), { level: 3, rank: 'Hatchling', into: 50, needed: 500 });
});

const session = (patch) => ({ id: 's', dateKey: TODAY, routineDayId: 'd', name: 'Push', ended: true, sets: 0, plannedSets: 15, fixedXp: null, ...patch });

test('one missed day in seven is forgiven, a second one ends the streak', () => {
  const all = Array.from({ length: 14 }, (_, i) => `2026-12-${String(i + 8).padStart(2, '0')}`); // 8th to 21st
  const without = (...missed) => new Set(all.filter((d) => !missed.includes(Number(d.slice(-2)))));
  assert.equal(currentStreak(without(18), TODAY), 13);
  assert.equal(currentStreak(without(18, 11), TODAY), 12);
  assert.equal(currentStreak(without(18, 15), TODAY), 5);
  assert.equal(longestStreak(without(18, 15)), 9);
});

test('finishing the plan is what pays: extra sets earn nothing, old workouts keep theirs', () => {
  assert.equal(workoutXp(session({ sets: 15 })), 200);
  assert.equal(workoutXp(session({ sets: 40 })), 200);
  assert.equal(workoutXp(session({ sets: 4 })), 80);
  assert.equal(workoutXp(session({ sets: 0 })), 0);
  assert.equal(workoutXp(session({ sets: 3, plannedSets: null })), 200);
  assert.equal(workoutXp(session({ sets: 22, fixedXp: 220 })), 220);
});

test('a new target changes nothing about days already kept', () => {
  const h = history({ proteinByDay: { '2026-12-20': 150, [TODAY]: 150 }, targetsByDay: { '2026-12-20': { proteinG: 150, waterMl: 3000 } } });
  assert.equal(totalXp(h, { proteinG: 150, waterMl: 3000 }), 50);
  assert.equal(totalXp(h, { proteinG: 180, waterMl: 3000 }), 25); // only the day still going
});

test('XP counts workouts and days that reached a target', () => {
  const h = history({
    sessions: [session({ sets: 15 })],
    proteinByDay: { '2026-12-21': 170, [TODAY]: 100 }, waterByDay: { [TODAY]: 3300 },
    weights: [{ dateKey: TODAY, kg: 94 }], sleepDays: [TODAY],
  });
  assert.equal(totalXp(h, { proteinG: 170, waterMl: 3300 }), 200 + 25 + 15 + 5 + 10);
});

// Every badge and how far along it is, worked out from the logs. Once earned a
// badge is kept with its day (useBadges.ts), so nothing that changes later takes
// it away. A badge added here is earned at once by whoever already did it. The
// id is also its artwork's file name
// (assets/badges/<id>.png), so ids must not change.
import {
  levelFor, loggedDays, longestRun, longestStreak, longestWeekRun, mondayKey, personalRecords, proteinDays, streakDays, totalXp, volumeOf,
  waterDays,
  type History, type Targets,
} from './stats';

export const BADGE_GROUPS = [
  'Training', 'Strength', 'Protein', 'Water', 'Streaks', 'Sleep', 'Body weight', 'Supplements', 'Perfect days', 'Ranks',
] as const;
export type BadgeGroup = (typeof BADGE_GROUPS)[number];

export interface Badge {
  id: string;
  group: BadgeGroup;
  title: string;
  detail: string;
  have: number;
  need: number;
  unit?: string;
  earnedOn?: string; // the day it was kept
}

export const isEarned = (b: Badge) => !!b.earnedOn || b.have >= b.need;
export const badgeProgress = (b: Badge) => (isEarned(b) ? 1 : Math.max(0, Math.min(1, b.have / b.need)));

export const withAwards = (list: Badge[], awards: Record<string, string>): Badge[] =>
  list.map((b) => (awards[b.id] ? { ...b, earnedOn: awards[b.id] } : b));

const MUSCLE_GROUPS = 9;
const GOOD_NIGHT_MINUTES = 7 * 60;
const TRAINING_DAYS_FOR_A_WEEK = 3;

const max = (values: number[]) => values.reduce((a, b) => Math.max(a, b), 0);

function groupSets<T>(h: History, keyOf: (s: History['sets'][number]) => string, value: (s: History['sets'][number]) => T) {
  const groups = new Map<string, T[]>();
  for (const s of h.sets) {
    const key = keyOf(s);
    const group = groups.get(key);
    if (group) group.push(value(s));
    else groups.set(key, [value(s)]);
  }
  return groups;
}

// How far from your first weigh-in to your target you have been, 0 to 1.
function goalProgress(h: History, targetKg: number | null | undefined): number {
  const start = h.weights[0]?.kg;
  if (!start || !targetKg || start === targetKg) return 0;
  return max(h.weights.map((w) => (w.kg - start) / (targetKg - start)));
}

// `old` counts streaks the way they were first counted, any log at all, for
// badges that were earned before the rule changed.
export function badges(h: History, targets: Targets, old = false): Badge[] {
  const workouts = groupSets(h, (s) => s.sessionId, (s) => s);
  const weeks = groupSets(h, (s) => mondayKey(s.dateKey), (s) => s);
  const daysInWeek = new Map([...weeks].map(([week, sets]) => [week, new Set(sets.map((s) => s.dateKey)).size]));
  const steadyWeeks = longestWeekRun([...daysInWeek].filter(([, n]) => n >= TRAINING_DAYS_FOR_A_WEEK).map(([w]) => w));
  const musclesInAWeek = max([...weeks.values()].map((sets) => new Set(sets.map((s) => s.muscle).filter(Boolean)).size));

  const heaviest = max(h.sets.filter((s) => s.reps > 0).map((s) => s.weight));
  const beaten = personalRecords(h.sets).filter((r) => r.improved).length;
  const biggestWorkout = Math.round(max([...workouts.values()].map(volumeOf)));
  const lifted = Math.round(volumeOf(h.sets));

  const protein = proteinDays(h, targets);
  const water = waterDays(h, targets);
  const streak = old ? longestRun([...loggedDays(h)]) : longestStreak(streakDays(h, targets));

  const goodNights = Object.keys(h.sleepMinutesByDay).filter((d) => h.sleepMinutesByDay[d] >= GOOD_NIGHT_MINUTES);
  const goal = Math.floor(goalProgress(h, targets.weightKg) * 100);

  const trained = new Set(h.sets.map((s) => s.dateKey));
  const [fed, slept] = [new Set(protein), new Set(h.sleepDays)];
  const perfect = water.filter((d) => trained.has(d) && fed.has(d) && slept.has(d)).length;
  const { level } = levelFor(totalXp(h, targets));

  const badge = (group: BadgeGroup, id: string, title: string, detail: string, have: number, need: number, unit?: string): Badge =>
    ({ id, group, title, detail, have, need, unit });

  return [
    badge('Training', 'first-set', 'First blood', 'Log your first set', h.sets.length, 1),
    badge('Training', 'workouts-10', 'Blooded', 'Do 10 workouts', workouts.size, 10),
    badge('Training', 'workouts-50', 'Veteran', 'Do 50 workouts', workouts.size, 50),
    badge('Training', 'workouts-100', 'Centurion', 'Do 100 workouts', workouts.size, 100),
    badge('Training', 'full-week', 'Full week', 'Train 5 days in one week', max([...daysInWeek.values()]), 5),
    badge('Training', 'weeks-4', 'Unbroken month', 'Train 3 days a week, 4 weeks running', steadyWeeks, 4),
    badge('Training', 'weeks-12', 'Season of war', 'Train 3 days a week, 12 weeks running', steadyWeeks, 12),
    badge('Training', 'whole-dragon', 'Whole dragon', 'Train all 9 muscle groups in a week', musclesInAWeek, MUSCLE_GROUPS),
    badge('Training', 'thousand', 'Thousand sets', 'Log 1,000 sets', h.sets.length, 1000),
    badge('Training', 'sets-5000', 'War machine', 'Log 5,000 sets', h.sets.length, 5000),

    badge('Strength', 'hundred', '100 kg club', 'Lift 100 kg in any exercise', heaviest, 100, 'kg'),
    badge('Strength', 'club-140', '140 kg club', 'Lift 140 kg in any exercise', heaviest, 140, 'kg'),
    badge('Strength', 'club-200', '200 kg club', 'Lift 200 kg in any exercise', heaviest, 200, 'kg'),
    badge('Strength', 'records', 'Record breaker', 'Beat your best on 5 exercises', beaten, 5),
    badge('Strength', 'records-15', 'Legend', 'Beat your best on 15 exercises', beaten, 15),
    badge('Strength', 'volume-10t', 'Ten tonne day', 'Lift 10,000 kg in one workout', biggestWorkout, 10_000, 'kg'),
    badge('Strength', 'volume-100t', 'Castle mover', 'Lift 100,000 kg in total', lifted, 100_000, 'kg'),
    badge('Strength', 'volume-1000t', 'Mountain mover', 'Lift 1,000,000 kg in total', lifted, 1_000_000, 'kg'),

    badge('Protein', 'protein-1', 'First feast', 'Hit your protein target once', protein.length, 1),
    badge('Protein', 'protein', 'Well fed', 'Hit protein 7 days in a row', longestRun(protein), 7),
    badge('Protein', 'protein-30', 'Endless feast', 'Hit protein 30 days in a row', longestRun(protein), 30),
    badge('Protein', 'protein-50-days', 'Great hunter', 'Hit protein on 50 days', protein.length, 50),
    badge('Protein', 'protein-150-days', 'Apex predator', 'Hit protein on 150 days', protein.length, 150),

    badge('Water', 'water-1', 'First sip', 'Hit your water target once', water.length, 1),
    badge('Water', 'water', 'Deep well', 'Hit water 7 days in a row', longestRun(water), 7),
    badge('Water', 'water-30', 'River run', 'Hit water 30 days in a row', longestRun(water), 30),
    badge('Water', 'water-50-days', 'Storm caller', 'Hit water on 50 days', water.length, 50),
    badge('Water', 'water-150-days', 'Sea dragon', 'Hit water on 150 days', water.length, 150),

    badge('Streaks', 'streak-7', 'Kindled', 'Train or hit a target 7 days running, with one day off a week', streak, 7),
    badge('Streaks', 'streak-30', 'Ablaze', 'Train or hit a target 30 days running, with one day off a week', streak, 30),
    badge('Streaks', 'streak-100', 'Inferno', 'Train or hit a target 100 days running, with one day off a week', streak, 100),
    badge('Streaks', 'streak-365', 'Eternal flame', 'Train or hit a target 365 days running, with one day off a week', streak, 365),

    badge('Sleep', 'sleep-7', 'Moonrise', 'Log your sleep 7 nights in a row', longestRun(h.sleepDays), 7),
    badge('Sleep', 'sleep', 'Sleeping dragon', 'Log 14 nights of sleep', h.sleepDays.length, 14),
    badge('Sleep', 'sleep-rested', 'Well rested', 'Sleep 7 hours or more, 7 nights in a row', longestRun(goodNights), 7),
    badge('Sleep', 'sleep-100', 'Long winter', 'Log 100 nights of sleep', h.sleepDays.length, 100),

    badge('Body weight', 'weigh-1', 'Stepping stone', 'Log your first weigh-in', h.weights.length, 1),
    badge('Body weight', 'weigh-30', 'Keeper of scales', 'Log 30 weigh-ins', h.weights.length, 30),
    badge('Body weight', 'goal-half', 'Halfway there', 'Get halfway to your target weight', goal, 50, '%'),
    badge('Body weight', 'goal', 'Reforged', 'Reach your target weight', goal, 100, '%'),

    badge('Supplements', 'supplements-7', 'Alchemist', 'Take supplements 7 days in a row', longestRun(h.supplementDays), 7),
    badge('Supplements', 'supplements-60', 'Master alchemist', 'Take supplements on 60 days', h.supplementDays.length, 60),

    badge('Perfect days', 'perfect-1', 'Perfect day', 'Train, hit protein and water, and log sleep in one day', perfect, 1),
    badge('Perfect days', 'perfect-20', 'Golden dragon', 'Have 20 perfect days', perfect, 20),

    badge('Ranks', 'rank-drake', 'Drake', 'Reach level 5', level, 5),
    badge('Ranks', 'rank-wyvern', 'Wyvern', 'Reach level 10', level, 10),
    badge('Ranks', 'rank-dragon', 'Dragon', 'Reach level 15', level, 15),
    badge('Ranks', 'rank-blood-wyrm', 'Blood Wyrm', 'Reach level 20', level, 20),
  ];
}

// The log as it stood at the end of a day.
function historyUntil(h: History, day: string): History {
  const upTo = <T>(byDay: Record<string, T>) => Object.fromEntries(Object.entries(byDay).filter(([d]) => d <= day));
  return {
    sets: h.sets.filter((s) => s.dateKey <= day),
    sessions: h.sessions.filter((s) => s.dateKey <= day),
    targetsByDay: h.targetsByDay,
    proteinByDay: upTo(h.proteinByDay),
    waterByDay: upTo(h.waterByDay),
    weights: h.weights.filter((w) => w.dateKey <= day),
    sleepDays: h.sleepDays.filter((d) => d <= day),
    sleepMinutesByDay: upTo(h.sleepMinutesByDay),
    supplementDays: h.supplementDays.filter((d) => d <= day),
  };
}

// The day a badge was earned, or null if it hasn't been. An earned badge stays
// earned as the log grows, so the first day that has it can be searched for by
// halves instead of replaying every day.
export function earnedOn(id: string, h: History, targets: Targets, old = false): string | null {
  const has = (history: History) => badges(history, targets, old).some((b) => b.id === id && isEarned(b));
  if (!has(h)) return null;
  const days = [
    ...new Set([
      ...h.sets.map((s) => s.dateKey),
      ...Object.keys(h.proteinByDay),
      ...Object.keys(h.waterByDay),
      ...h.weights.map((w) => w.dateKey),
      ...h.sleepDays,
      ...h.supplementDays,
    ]),
  ].sort();
  let [low, high] = [0, days.length - 1];
  while (low < high) {
    const middle = (low + high) >> 1;
    if (has(historyUntil(h, days[middle]))) high = middle;
    else low = middle + 1;
  }
  return days[low];
}

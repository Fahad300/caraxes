// Turns the counts from measures.ts into the few lines worth reading. Pure,
// tested in scripts/usage.test.mjs.
import { daysAgo, type HistorySession } from './stats';

export interface Count {
  day: string;
  name: string;
  times: number;
  total: number;
}

const DAYS = 28;
const WAYS: Record<string, string> = {
  repeat: 'the same again',
  saved: 'a saved meal',
  recent: 'a food from before',
  search: 'searching',
  typed: 'typing numbers',
};
const REMINDERS: Record<string, string> = {
  workout: 'workout',
  meal: 'meals',
  water: 'water',
  supplements: 'supplements',
  weight: 'weigh-in',
  sleep: 'sleep',
  bedtime: 'before bed',
  review: 'daily review',
  comeback: 'come back',
  other: 'other',
};
const TROUBLE: Record<string, string> = {
  key: 'key refused',
  region: 'not in this country',
  quota: 'free use ran out',
  'no-quota': 'no free use',
  busy: 'busy',
  gone: 'model retired',
  offline: 'no connection',
  slow: 'too slow',
  blocked: 'wouldn’t answer',
  unclear: 'broken answer',
  unheard: 'heard nothing',
  failed: 'other',
};

export function summaryOf(counts: Count[], sessions: HistorySession[], today: string): { label: string; value: string }[] {
  const since = daysAgo(today, DAYS - 1);
  const sums = new Map<string, { times: number; total: number }>();
  for (const c of counts) {
    if (c.day < since) continue;
    const sum = sums.get(c.name) ?? { times: 0, total: 0 };
    sums.set(c.name, { times: sum.times + c.times, total: sum.total + c.total });
  }
  const times = (name: string) => sums.get(name)?.times ?? 0;
  const under = (prefix: string, names: Record<string, string>) =>
    [...sums]
      .filter(([name]) => name.startsWith(prefix))
      .map(([name, sum]) => ({ name: names[name.slice(prefix.length)] ?? name.slice(prefix.length), ...sum }))
      .sort((a, b) => b.times - a.times);
  const list = (items: { name: string; times: number }[]) => items.map((i) => `${i.name} ${i.times}`).join(', ') || 'None';

  const lately = sessions.filter((s) => s.dateKey >= since && s.sets > 0);
  const finished = lately.filter((s) => (s.plannedSets ? s.sets >= s.plannedSets : s.ended)).length;
  const sets = times('set:edited') + times('set:as-filled');
  const failures = under('flame:', TROUBLE).filter((f) => f.name !== 'answered');
  const rows = [
    { label: 'Workouts finished as planned', value: `${finished} of ${lately.length}` },
    { label: 'Sets logged without changing a number', value: sets ? `${Math.round((times('set:as-filled') / sets) * 100)}%` : 'None yet' },
    ...under('meal:', WAYS).map((w) => ({ label: `Logging food by ${w.name}`, value: `${Math.round(w.total / w.times)} s, ${w.times} times` })),
    { label: 'Food searches that found nothing', value: String(times('food-search:nothing')) },
    { label: 'Reminders you tapped', value: list(under('reminder:', REMINDERS)) },
  ];
  if (times('flame:answered') || failures.length) {
    rows.push({ label: 'The Flame answered', value: `${times('flame:answered')} times` });
    rows.push({ label: 'The Flame couldn’t', value: list(failures) });
  }
  const screens = under('open:', { '/': 'Home' })
    .slice(0, 5)
    .map((s) => ({ ...s, name: s.name.replace(/^\//, '').replaceAll(/[/-]/g, ' ') }));
  rows.push({ label: 'Screens you open most', value: list(screens) });
  return rows;
}

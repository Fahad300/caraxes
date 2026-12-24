// What each day adds up to, kept ready so looking back over a year doesn't add
// up every meal again. Only the days that changed are worked out anew.
import { takeChangedDays, tables } from './store';

export interface DayTotal {
  proteinG?: number;
  waterMl?: number;
  sleepMinutes?: number;
  supplements?: number; // how many were ticked
}

const totals: Record<string, DayTotal> = {};
let latest: Readonly<Record<string, DayTotal>> = {};

export function dayTotals(): Readonly<Record<string, DayTotal>> {
  const days = takeChangedDays();
  if (days && !days.size) return latest;
  if (days) for (const day of days) delete totals[day];
  else for (const day of Object.keys(totals)) delete totals[day];

  const add = (day: string, key: keyof DayTotal, amount: number) => {
    if (days && !days.has(day)) return;
    const total = (totals[day] ??= {});
    total[key] = (total[key] ?? 0) + amount;
  };
  for (const r of tables.food_logs) add(r.logged_on, 'proteinG', r.protein_g ?? 0);
  for (const r of tables.water_logs) add(r.logged_on, 'waterMl', r.amount_ml ?? 0);
  for (const r of tables.sleep_logs) add(r.logged_on, 'sleepMinutes', r.duration_minutes ?? 0);
  for (const r of tables.supplement_logs) add(r.taken_on, 'supplements', 1);
  latest = { ...totals };
  return latest;
}

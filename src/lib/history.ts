import { useQuery } from '@tanstack/react-query';

import { readDayTotals, readKept, readWeights, readWorkouts, type DayTotal } from './logs';
import type { History, Targets } from './stats';

const EMPTY: History = {
  sets: [], sessions: [], proteinByDay: {}, waterByDay: {}, weights: [], sleepDays: [], sleepMinutesByDay: {}, supplementDays: [], targetsByDay: {},
};

function column(totals: Record<string, DayTotal>, key: keyof DayTotal): Record<string, number> {
  const byDay: Record<string, number> = {};
  for (const day of Object.keys(totals)) {
    const value = totals[day][key];
    if (value !== undefined) byDay[day] = value;
  }
  return byDay;
}

export async function loadHistory(): Promise<History> {
  const [{ sets, sessions }, totals, weights, kept] = await Promise.all([readWorkouts(), readDayTotals(), readWeights(), readKept()]);
  const sleepMinutesByDay = column(totals, 'sleepMinutes');
  const targetsByDay: Record<string, Targets> = {};
  for (const day of Object.keys(kept)) targetsByDay[day] = { proteinG: kept[day].proteinG, waterMl: kept[day].waterMl };
  return {
    sets,
    sessions,
    proteinByDay: column(totals, 'proteinG'),
    waterByDay: column(totals, 'waterMl'),
    weights,
    sleepDays: Object.keys(sleepMinutesByDay),
    sleepMinutesByDay,
    supplementDays: Object.keys(column(totals, 'supplements')),
    targetsByDay,
  };
}

// Every log you've made, for the screens that look back over time. Any write
// in the app refreshes it (see queryClient.ts), so callers never have to.
export function useHistory() {
  const query = useQuery({ queryKey: ['history'], queryFn: loadHistory });
  return { history: query.data ?? EMPTY, isPending: query.isPending };
}

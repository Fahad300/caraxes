import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useMemo } from 'react';

import { readWorkouts } from './logs';
import { useActiveRoutine } from './routine';
import { currentWeek, weekBounds, type WeekDay } from './week';

export interface DayProgress extends WeekDay {
  loggedSets: number;
  done: boolean;
}

export interface WeekProgress {
  days: DayProgress[];
  loggedSets: number;
  plannedSets: number;
  fraction: number;
}

function build(days: WeekDay[], countsByDay: Record<string, number>): WeekProgress {
  const progress = days.map((d) => {
    // Clamp: a reloaded app starts a new session row for the same routine
    // day, and extra sets beyond the plan shouldn't push the bar past 100%.
    const loggedSets = Math.min(countsByDay[d.key] ?? 0, d.plannedSets);
    return { ...d, loggedSets, done: d.plannedSets > 0 && loggedSets >= d.plannedSets };
  });
  const loggedSets = progress.reduce((sum, d) => sum + d.loggedSets, 0);
  const plannedSets = progress.reduce((sum, d) => sum + d.plannedSets, 0);
  return { days: progress, loggedSets, plannedSets, fraction: plannedSets === 0 ? 0 : loggedSets / plannedSets };
}

// Sets logged against the routine for the current week. Counted by the
// routine day each session was started for, so doing Friday's workout on a
// Saturday still ticks off Friday.
export function useWeekProgress() {
  const queryClient = useQueryClient();
  const { start, end } = weekBounds();
  const routine = useActiveRoutine().data;

  const query = useQuery({
    queryKey: ['weekProgress', start, end],
    queryFn: async () => {
      const { sessions } = await readWorkouts();
      const counts: Record<string, number> = {};
      for (const s of sessions) {
        if (!s.routineDayId || s.dateKey < start || s.dateKey > end) continue;
        counts[s.routineDayId] = (counts[s.routineDayId] ?? 0) + s.sets;
      }
      return counts;
    },
  });

  const progress = useMemo(
    () => build(currentWeek(routine?.days ?? []), query.data ?? {}),
    [routine, query.data]
  );

  const reload = useCallback(
    () => queryClient.invalidateQueries({ queryKey: ['weekProgress'] }),
    [queryClient]
  );

  return { ...progress, reload };
}

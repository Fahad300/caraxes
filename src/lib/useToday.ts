import type { Href } from 'expo-router';

import { useActiveRoutine } from './routine';
import { useWeekProgress } from './useWeekProgress';
import { todayWeekday } from './week';
import { useDaySession } from './workout';

// Today's scheduled workout and the one thing to do about it: start, carry on,
// or, on a rest day, pick another day.
export function useToday() {
  const routine = useActiveRoutine().data;
  const week = useWeekProgress();
  const day = routine?.days.find((d) => d.weekday === todayWeekday());
  const progress = week.days.find((d) => d.key === day?.id);
  const session = useDaySession(day?.id).data;

  const trainable = !!day && day.exercises.length > 0;
  const started = !!progress && progress.loggedSets > 0;
  const done = !!progress?.done || !!session?.endedAt;

  const href: Href =
    trainable && !done ? { pathname: '/workout-session', params: { dayId: day.id } } : '/workout';
  const actionLabel = !trainable
    ? 'Choose a workout'
    : done
      ? 'See this week’s workouts'
      : started
        ? 'Resume workout'
        : 'Start today’s workout';

  return { day: trainable ? day : undefined, progress, week, started, done, href, actionLabel };
}

import { addDays } from '../../core/dates'
import type { LogView } from '../../core/useLog'

export function checkinOn(log: LogView, day: string) {
  return log.of('day.checkin').filter((e) => e.day === day).at(-1)
}

/** Consecutive days that started with a check-in. Today counts once done. */
export function morningStreak(log: LogView, today: string): number {
  const days = new Set(log.of('day.checkin').map((e) => e.day))
  let day = days.has(today) ? today : addDays(today, -1)
  let n = 0
  while (days.has(day) && n < 4000) {
    n++
    day = addDays(day, -1)
  }
  return n
}

export const ENERGY = ['Drained', 'Low', 'Steady', 'Good', 'On fire'] as const

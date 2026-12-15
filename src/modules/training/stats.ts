import { addDays, weekday } from '../../core/dates'
import type { AppEvent } from '../../core/events'
import type { LogView } from '../../core/useLog'
import { e1rm } from './overload'

export type SetEvent = AppEvent<'training.set'>

/** Sets for one exercise, grouped by day, oldest day first. */
export function setsByDay(sets: SetEvent[], exercise: string): Map<string, SetEvent[]> {
  const out = new Map<string, SetEvent[]>()
  for (const s of sets) {
    if (s.payload.exercise !== exercise) continue
    const list = out.get(s.day) ?? []
    list.push(s)
    out.set(s.day, list)
  }
  return out
}

/** The most recent day before `day` on which this exercise was trained. */
export function lastSessionBefore(sets: SetEvent[], exercise: string, day: string): SetEvent[] {
  let best: string | undefined
  for (const s of sets) if (s.payload.exercise === exercise && s.day < day && (!best || s.day > best)) best = s.day
  return best ? sets.filter((s) => s.payload.exercise === exercise && s.day === best) : []
}

/** Sets that beat every earlier set of the same exercise on estimated 1RM. */
export function personalRecords(sets: SetEvent[]): SetEvent[] {
  const best = new Map<string, number>()
  const prs: SetEvent[] = []
  for (const s of sets) {
    const v = e1rm(s.payload.weight, s.payload.reps)
    const prev = best.get(s.payload.exercise)
    if (prev !== undefined && v > prev + 1e-9 && s.payload.weight > 0) prs.push(s)
    if (prev === undefined || v > prev) best.set(s.payload.exercise, v)
  }
  return prs
}

/** Days that have a finished session. */
export function trainedDays(log: LogView): Set<string> {
  return new Set(log.of('training.finished').map((e) => e.day))
}

/**
 * Training flame: consecutive planned training days (Mon–Fri) with a finished
 * session. Weekends never break it, and today only counts once it's done.
 */
export function trainingStreak(log: LogView, today: string): number {
  const done = trainedDays(log)
  let day = done.has(today) ? today : addDays(today, -1)
  let n = 0
  for (let guard = 0; guard < 4000; guard++) {
    if (weekday(day) <= 5) {
      if (!done.has(day)) break
      n++
    }
    day = addDays(day, -1)
  }
  return n
}

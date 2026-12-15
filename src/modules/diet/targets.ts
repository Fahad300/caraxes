import { addDays } from '../../core/dates'
import type { LogView } from '../../core/useLog'
import type { MealPayload } from './events'

/** Starting defaults. Change them on the Eat screen. */
export const DEFAULT_TARGETS = { kcal: 2200, protein: 170 }

export function targets(log: LogView) {
  return {
    kcal: log.setting('diet.kcalTarget', DEFAULT_TARGETS.kcal),
    protein: log.setting('diet.proteinTarget', DEFAULT_TARGETS.protein),
  }
}

export function totalsByDay(log: LogView): Map<string, { kcal: number; protein: number; meals: number }> {
  const out = new Map<string, { kcal: number; protein: number; meals: number }>()
  for (const m of log.of('diet.meal')) {
    const t = out.get(m.day) ?? { kcal: 0, protein: 0, meals: 0 }
    t.kcal += m.payload.kcal
    t.protein += m.payload.protein
    t.meals += 1
    out.set(m.day, t)
  }
  return out
}

/** Consecutive days hitting the protein target. Today only counts once hit. */
export function proteinStreak(log: LogView, today: string): number {
  const totals = totalsByDay(log)
  const { protein } = targets(log)
  const hit = (d: string) => (totals.get(d)?.protein ?? 0) >= protein
  let day = hit(today) ? today : addDays(today, -1)
  let n = 0
  while (hit(day) && n < 4000) {
    n++
    day = addDays(day, -1)
  }
  return n
}

export function favourites(log: LogView): MealPayload[] {
  return log.setting<MealPayload[]>('diet.favourites', [])
}

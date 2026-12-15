import type { LogView } from '../../core/useLog'

/** One weigh-in per day: the last one logged that day. Oldest first. */
export function dailyWeights(log: LogView): { day: string; kg: number; id: string }[] {
  const byDay = new Map<string, { day: string; kg: number; id: string }>()
  for (const e of log.of('body.weight')) byDay.set(e.day, { day: e.day, kg: e.payload.kg, id: e.id })
  return [...byDay.values()].sort((a, b) => (a.day < b.day ? -1 : 1))
}

/** Where the journey started: the saved start weight, else the first weigh-in. */
export function startWeight(log: LogView): number | undefined {
  const s = log.setting<number | null>('body.startWeight', null)
  return s ?? dailyWeights(log)[0]?.kg
}

/** First day the weight was `kg` or more below the start. */
export function dayLost(log: LogView, kg: number): string | undefined {
  const start = startWeight(log)
  if (start === undefined) return undefined
  return dailyWeights(log).find((w) => start - w.kg >= kg - 1e-9)?.day
}

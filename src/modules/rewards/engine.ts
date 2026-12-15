import type { Achievement, Grant, RewardSource } from '../../core/module'
import type { LogView } from '../../core/useLog'
import { levelFor, stageFor } from './levels'

export interface RewardState {
  xp: number
  level: number
  into: number
  span: number
  stage: ReturnType<typeof stageFor>
  grants: Grant[]
  xpByDay: Map<string, number>
  streaks: { id: string; name: string; days: number }[]
  achievements: (Achievement & { day?: string })[]
}

/** Everything is recomputed from the log, so rule changes apply to past work too. */
export function computeRewards(log: LogView, sources: RewardSource[], today: string): RewardState {
  const grants = sources.flatMap((s) => s.grants(log)).sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0))
  const xp = grants.reduce((n, g) => n + g.xp, 0)
  const xpByDay = new Map<string, number>()
  for (const g of grants) xpByDay.set(g.day, (xpByDay.get(g.day) ?? 0) + g.xp)
  const lvl = levelFor(xp)
  return {
    xp,
    ...lvl,
    stage: stageFor(lvl.level),
    grants,
    xpByDay,
    streaks: sources.flatMap((s) => (s.streaks ?? []).map((st) => ({ id: st.id, name: st.name, days: st.compute(log, today) }))),
    achievements: sources.flatMap((s) => (s.achievements ?? []).map((a) => ({ ...a, day: a.earned(log) }))),
  }
}

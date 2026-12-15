import type { Grant, RewardSource } from '../../core/module'
import { proteinStreak, targets, totalsByDay } from './targets'

export const dietRewards: RewardSource = {
  grants(log) {
    const out: Grant[] = []
    const perDay = new Map<string, number>()
    for (const m of log.of('diet.meal')) {
      const n = (perDay.get(m.day) ?? 0) + 1
      perDay.set(m.day, n)
      if (n <= 5) out.push({ id: m.id, day: m.day, xp: 5, reason: 'Meal logged' })
    }
    const t = targets(log)
    for (const [day, tot] of totalsByDay(log)) {
      if (tot.protein >= t.protein) out.push({ id: `protein-${day}`, day, xp: 50, reason: 'Protein target hit' })
      if (tot.meals >= 2 && tot.kcal <= t.kcal) out.push({ id: `kcal-${day}`, day, xp: 30, reason: 'Stayed within calories' })
    }
    return out
  },
  streaks: [{ id: 'protein', name: 'Protein flame', compute: proteinStreak }],
  achievements: [
    { id: 'first-feast', name: 'First Feast', description: 'Log your first meal', icon: 'feast', earned: (log) => log.of('diet.meal')[0]?.day },
    {
      id: 'protein-week',
      name: 'Fed Like a Dragon',
      description: 'Hit protein 7 days in a row',
      icon: 'flame',
      earned: (log) => {
        const days = [...totalsByDay(log).keys()].sort()
        return days.find((d) => proteinStreak(log, d) >= 7)
      },
    },
    {
      id: 'scribe',
      name: 'Keeper of the Larder',
      description: 'Log meals on 30 different days',
      icon: 'scroll',
      earned: (log) => [...totalsByDay(log).keys()].sort()[29],
    },
  ],
}

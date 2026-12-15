import { weekday, addDays } from '../../core/dates'
import type { Grant, RewardSource } from '../../core/module'
import { exerciseById } from './program'
import { personalRecords, trainingStreak } from './stats'

export const trainingRewards: RewardSource = {
  grants(log) {
    const out: Grant[] = []
    const seen = new Set<string>()
    for (const f of log.of('training.finished')) {
      const k = `${f.day}:${f.payload.session}`
      if (seen.has(k)) continue
      seen.add(k)
      out.push({ id: f.id, day: f.day, xp: 100, reason: 'Session complete' })
    }
    const sets = log.of('training.set')
    for (const s of sets) out.push({ id: s.id, day: s.day, xp: 5, reason: 'Set logged' })
    for (const pr of personalRecords(sets)) {
      const name = exerciseById(pr.payload.exercise)?.name ?? pr.payload.name
      out.push({ id: `pr-${pr.id}`, day: pr.day, xp: 30, reason: `Record: ${name} ${pr.payload.weight}×${pr.payload.reps}` })
    }
    return out
  },
  streaks: [{ id: 'training', name: 'Training flame', compute: trainingStreak }],
  achievements: [
    {
      id: 'first-flame',
      name: 'First Flame',
      description: 'Finish your first session',
      icon: 'flame',
      earned: (log) => log.of('training.finished')[0]?.day,
    },
    {
      id: 'kindled',
      name: 'Kindled',
      description: 'Finish 10 sessions',
      icon: 'spark',
      earned: (log) => log.of('training.finished')[9]?.day,
    },
    {
      id: 'forged',
      name: 'Forged in Fire',
      description: 'Finish 50 sessions',
      icon: 'shield',
      earned: (log) => log.of('training.finished')[49]?.day,
    },
    {
      id: 'iron-scale',
      name: 'Iron Scale',
      description: 'Set your first personal record',
      icon: 'shield',
      earned: (log) => personalRecords(log.of('training.set'))[0]?.day,
    },
    {
      id: 'hoard',
      name: "Dragon's Hoard",
      description: 'Set 25 personal records',
      icon: 'trophy',
      earned: (log) => personalRecords(log.of('training.set'))[24]?.day,
    },
    {
      id: 'full-week',
      name: 'Five Fires',
      description: 'Finish all five planned days in one week',
      icon: 'wyrm',
      earned: (log) => {
        const byWeek = new Map<string, Set<number>>()
        for (const f of log.of('training.finished')) {
          const wd = weekday(f.day)
          const monday = addDays(f.day, 1 - wd)
          const set = byWeek.get(monday) ?? new Set()
          set.add(wd)
          byWeek.set(monday, set)
          if ([1, 2, 3, 4, 5].every((d) => set.has(d))) return f.day
        }
        return undefined
      },
    },
    {
      id: 'unbroken',
      name: 'Unbroken Flame',
      description: 'Reach a 20-day training flame',
      icon: 'flame',
      earned: (log) => {
        for (const f of log.of('training.finished')) if (trainingStreak(log, f.day) >= 20) return f.day
        return undefined
      },
    },
  ],
}

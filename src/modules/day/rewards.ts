import type { RewardSource } from '../../core/module'
import { morningStreak } from './stats'

export const dayRewards: RewardSource = {
  grants(log) {
    const seen = new Set<string>()
    return log.of('day.checkin').flatMap((e) => {
      if (seen.has(e.day)) return []
      seen.add(e.day)
      return [{ id: `checkin-${e.day}`, day: e.day, xp: 20, reason: 'Started the day' }]
    })
  },
  streaks: [{ id: 'morning', name: 'Morning flame', compute: morningStreak }],
  achievements: [
    { id: 'first-dawn', name: 'First Dawn', description: 'Start your day with a check-in', icon: 'sunrise', earned: (log) => log.of('day.checkin')[0]?.day },
    {
      id: 'dawn-week',
      name: 'Dawn Watcher',
      description: 'Start 7 days in a row',
      icon: 'spark',
      earned: (log) => log.of('day.checkin').find((e) => morningStreak(log, e.day) >= 7)?.day,
    },
  ],
}

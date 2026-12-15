import type { RewardSource } from '../../core/module'
import type { LogView } from '../../core/useLog'
import { activityXp, kind } from './kinds'

const nth = (log: LogView, kinds: string[], n: number) => log.of('activity.session').filter((e) => kinds.includes(e.payload.kind))[n - 1]?.day

export const activityRewards: RewardSource = {
  grants(log) {
    return log.of('activity.session').map((e) => ({
      id: e.id,
      day: e.day,
      xp: activityXp(e.payload.kind, e.payload.durationMin),
      reason: `${kind(e.payload.kind).name} · ${e.payload.durationMin} min`,
    }))
  },
  achievements: [
    { id: 'court-dragon', name: 'Court Dragon', description: 'Play 10 padel or badminton sessions', icon: 'racket', earned: (log) => nth(log, ['padel', 'badminton'], 10) },
    { id: 'sea-serpent', name: 'Sea Serpent', description: 'Swim 10 times', icon: 'wave', earned: (log) => nth(log, ['swimming'], 10) },
    {
      id: 'long-flight',
      name: 'Long Flight',
      description: 'One cardio session of 60 minutes or more',
      icon: 'wyrm',
      earned: (log) => log.of('activity.session').find((e) => kind(e.payload.kind).cardio && e.payload.durationMin >= 60)?.day,
    },
  ],
}

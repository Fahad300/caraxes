import type { IconName } from '../../ui/icons'
import type { Achievement, Grant, RewardSource } from '../../core/module'
import { dailyWeights, dayLost } from './stats'

const shed = (kg: number, name: string, icon: IconName): Achievement => ({
  id: `shed-${kg}`,
  name,
  description: `Lose ${kg} kg from your starting weight`,
  icon,
  earned: (log) => dayLost(log, kg),
})

export const bodyRewards: RewardSource = {
  grants(log) {
    return dailyWeights(log).map<Grant>((w) => ({ id: `weigh-${w.day}`, day: w.day, xp: 10, reason: 'Weighed in' }))
  },
  achievements: [
    { id: 'first-weigh', name: 'Know Thyself', description: 'Log your first weigh-in', icon: 'scale', earned: (log) => dailyWeights(log)[0]?.day },
    shed(3, 'Shedding Scales', 'claw'),
    shed(5, 'Lighter Wings', 'wyrm'),
    shed(10, 'Reborn in Flame', 'flame'),
  ],
}

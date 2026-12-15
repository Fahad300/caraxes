import type { AppModule } from '../../core/module'
import { DietPage } from './DietPage'
import './events'
import { dietRewards } from './rewards'

export const dietModule: AppModule = {
  id: 'diet',
  title: 'Eat',
  icon: 'feast',
  path: '/eat',
  Page: DietPage,
  rewards: dietRewards,
  timeline: (log, day) =>
    log
      .of('diet.meal')
      .filter((e) => e.day === day)
      .map((e) => ({ id: e.id, at: e.ts, icon: 'feast', title: e.payload.name, detail: `${e.payload.kcal} kcal · ${e.payload.protein} g protein` })),
}

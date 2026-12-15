import type { AppModule } from '../../core/module'
import { DietPage } from './DietPage'
import './events'
import { dietRewards } from './rewards'
import { DietTodayCard } from './TodayCard'

export const dietModule: AppModule = {
  id: 'diet',
  title: 'Eat',
  icon: '🍖',
  path: '/eat',
  Page: DietPage,
  TodayCard: DietTodayCard,
  rewards: dietRewards,
  timeline: (log, day) =>
    log
      .of('diet.meal')
      .filter((e) => e.day === day)
      .map((e) => ({ id: e.id, at: e.ts, icon: '🍖', title: e.payload.name, detail: `${e.payload.kcal} kcal · ${e.payload.protein} g protein` })),
}

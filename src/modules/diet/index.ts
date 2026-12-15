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
}

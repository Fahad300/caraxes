import type { AppModule } from '../../core/module'
import { BodyPage } from './BodyPage'
import './events'
import { bodyRewards } from './rewards'
import { BodyTodayCard } from './TodayCard'

export const bodyModule: AppModule = {
  id: 'body',
  title: 'Body',
  icon: '⚖️',
  path: '/body',
  Page: BodyPage,
  TodayCard: BodyTodayCard,
  rewards: bodyRewards,
}

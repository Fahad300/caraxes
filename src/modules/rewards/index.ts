import type { AppModule } from '../../core/module'
import { LairPage } from './LairPage'

/** The reward system. It owns no events: it reads every module's RewardSource. */
export const rewardsModule: AppModule = {
  id: 'rewards',
  title: 'Lair',
  icon: 'wyrm',
  path: '/lair',
  Page: LairPage,
}

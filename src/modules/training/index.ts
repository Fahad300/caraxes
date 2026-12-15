import type { AppModule } from '../../core/module'
import './events'
import { trainingRewards } from './rewards'
import { trainingTimeline } from './timeline'
import { TrainingTodayCard } from './TodayCard'
import { TrainPage } from './TrainPage'

export const trainingModule: AppModule = {
  id: 'training',
  title: 'Train',
  icon: 'blades',
  path: '/train',
  Page: TrainPage,
  TodayCard: TrainingTodayCard,
  rewards: trainingRewards,
  timeline: trainingTimeline,
}

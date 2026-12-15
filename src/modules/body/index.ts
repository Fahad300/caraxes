import type { AppModule } from '../../core/module'
import { BodyPage } from './BodyPage'
import './events'
import { bodyRewards } from './rewards'
import { BodyTodayCard } from './TodayCard'

export const bodyModule: AppModule = {
  id: 'body',
  title: 'Body',
  icon: 'scale',
  path: '/body',
  Page: BodyPage,
  TodayCard: BodyTodayCard,
  rewards: bodyRewards,
  timeline: (log, day) =>
    log
      .of('body.weight')
      .filter((e) => e.day === day)
      .slice(-1)
      .map((e) => ({ id: e.id, at: e.ts, icon: 'scale', title: 'Weighed in', detail: `${e.payload.kg} kg` })),
}

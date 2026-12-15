import type { AppModule } from '../../core/module'
import { ActivityPage } from './ActivityPage'
import './events'
import { kind } from './kinds'
import { activityRewards } from './rewards'

export const activityModule: AppModule = {
  id: 'activity',
  title: 'Play',
  icon: 'racket',
  path: '/play',
  Page: ActivityPage,
  rewards: activityRewards,
  timeline: (log, day) =>
    log
      .of('activity.session')
      .filter((e) => e.day === day)
      .map((e) => ({ id: e.id, at: e.payload.startedAt, icon: kind(e.payload.kind).icon, title: kind(e.payload.kind).name, detail: `${e.payload.durationMin} min` })),
}

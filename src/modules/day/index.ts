import type { AppModule } from '../../core/module'
import './events'
import { dayRewards } from './rewards'
import { ENERGY } from './stats'
import { DayPage } from './DayPage'
import { StartDayCard } from './StartDayCard'

/** Start my day. Shown on Today; it has no nav tab. */
export const dayModule: AppModule = {
  id: 'day',
  title: 'Day',
  path: '/day',
  Page: DayPage,
  TodayCard: StartDayCard,
  rewards: dayRewards,
  timeline: (log, day) =>
    log
      .of('day.checkin')
      .filter((e) => e.day === day)
      .map((e) => ({
        id: e.id,
        at: e.ts,
        icon: 'sunrise',
        title: 'Day started',
        detail: [e.payload.sleepHours !== undefined && `slept ${e.payload.sleepHours} h`, e.payload.energy && `energy ${ENERGY[e.payload.energy - 1].toLowerCase()}`].filter(Boolean).join(' · '),
      })),
}

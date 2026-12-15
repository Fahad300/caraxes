import type { TimelineItem } from '../../core/module'
import type { LogView } from '../../core/useLog'
import { programDayByKey } from './program'
import { sessionsOn } from './stats'

export function trainingTimeline(log: LogView, day: string): TimelineItem[] {
  return sessionsOn(log, day).map((s) => {
    const name = programDayByKey(s.session)?.name ?? s.session
    const mins = s.finished?.payload.durationMin
    return {
      id: `train-${day}-${s.session}`,
      at: s.startedAt ?? s.finished!.ts,
      icon: 'blades',
      title: `Gym · ${name}`,
      detail: `${s.sets.length} ${s.sets.length === 1 ? "set" : "sets"}${s.finished ? (mins ? ` · ${mins} min` : ' · done') : ' · in progress'}`,
    }
  })
}

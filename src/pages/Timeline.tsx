import { useState } from 'react'
import { addDays, dayKey, formatDay } from '../core/dates'
import { useModules } from '../core/modules'
import { useLog } from '../core/useLog'
import { Icon } from '../ui/icons'
import { Card, Empty } from '../ui/kit'

/** Today's timeline: every module's entries for the day, in time order. */
export function Timeline() {
  const log = useLog()
  const modules = useModules()
  const today = dayKey()
  const [day, setDay] = useState(today)
  const items = modules.flatMap((m) => m.timeline?.(log, day) ?? []).sort((a, b) => (a.at < b.at ? -1 : 1))
  return (
    <Card
      title="Your day"
      icon="list"
      right={
        <div className="flex items-center text-sm text-smoke">
          <button className="grid h-11 w-9 place-items-center" aria-label="Previous day" onClick={() => setDay(addDays(day, -1))}>
            <Icon name="chevronLeft" size={16} />
          </button>
          <span className="min-w-16 text-center">{day === today ? 'Today' : formatDay(day, { weekday: 'short', day: 'numeric' })}</span>
          <button className="grid h-11 w-9 place-items-center disabled:opacity-30" aria-label="Next day" disabled={day >= today} onClick={() => setDay(addDays(day, 1))}>
            <Icon name="chevronRight" size={16} />
          </button>
        </div>
      }
    >
      {items.length === 0 ? (
        <Empty>Nothing logged yet.</Empty>
      ) : (
        <ol className="relative ml-3 border-l border-crimson/30">
          {items.map((it) => (
            <li key={it.id} className="relative pb-4 pl-6 last:pb-0">
              <span className="absolute -left-[15px] top-0 grid h-[30px] w-[30px] place-items-center rounded-full bg-gradient-to-b from-cinder to-abyss text-flame shadow-[0_0_0_2px_rgb(20_16_18),0_0_10px_rgb(224_36_60/0.35)] ring-1 ring-crimson/40" aria-hidden>
                <Icon name={it.icon} size={15} />
              </span>
              <div className="flex items-baseline justify-between gap-2">
                <span className="font-semibold">{it.title}</span>
                <span className="shrink-0 text-xs tabular-nums text-smoke">{new Date(it.at).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}</span>
              </div>
              {it.detail && <div className="text-xs text-smoke">{it.detail}</div>}
            </li>
          ))}
        </ol>
      )}
    </Card>
  )
}

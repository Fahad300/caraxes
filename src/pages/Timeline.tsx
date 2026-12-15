import { useState } from 'react'
import { addDays, dayKey, formatDay } from '../core/dates'
import { useModules } from '../core/modules'
import { useLog } from '../core/useLog'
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
      right={
        <div className="flex items-center text-sm text-smoke">
          <button className="h-11 w-9" aria-label="Previous day" onClick={() => setDay(addDays(day, -1))}>
            ←
          </button>
          <span className="min-w-16 text-center">{day === today ? 'Today' : formatDay(day, { weekday: 'short', day: 'numeric' })}</span>
          <button className="h-11 w-9 disabled:opacity-30" aria-label="Next day" disabled={day >= today} onClick={() => setDay(addDays(day, 1))}>
            →
          </button>
        </div>
      }
    >
      {items.length === 0 ? (
        <Empty>Nothing logged yet.</Empty>
      ) : (
        <ol className="relative ml-2 border-l border-ash">
          {items.map((it) => (
            <li key={it.id} className="relative pb-3 pl-5 last:pb-0">
              <span className="absolute -left-3 top-0 grid h-6 w-6 place-items-center rounded-full bg-cinder text-sm ring-2 ring-coal" aria-hidden>
                {it.icon}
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

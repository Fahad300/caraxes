import { useCallback, useState } from 'react'
import { dayKey, formatDay, weekday } from '../../core/dates'
import { record, remove } from '../../core/log'
import { useLog } from '../../core/useLog'
import { Button, Card, Page } from '../../ui/kit'
import { useToast } from '../../ui/toast'
import { ExerciseCard } from './ExerciseCard'
import { PROGRAM, programDay, programDayByKey, RULES } from './program'
import { RestTimer, restSeconds } from './RestTimer'
import { trainingStreak } from './stats'

export function TrainPage() {
  const log = useLog()
  const toast = useToast()
  const today = dayKey()
  const planned = programDay(weekday(today))
  const [key, setKey] = useState(planned?.key ?? PROGRAM[0].key)
  const [rest, setRest] = useState<{ at: number; secs: number } | null>(null)
  const day = programDayByKey(key)!
  const finished = log.of('training.finished').find((f) => f.day === today && f.payload.session === key)
  const setsToday = log.of('training.set').filter((s) => s.day === today && s.payload.session === key)
  const target = day.exercises.reduce((n, e) => n + e.sets, 0)
  const streak = trainingStreak(log, today)

  const finish = async () => {
    if (finished) return remove(finished.id)
    const first = setsToday[0]
    const durationMin = first ? Math.round((Date.now() - Date.parse(first.ts)) / 60000) : undefined
    await record('training.finished', { session: key, durationMin })
    toast('Session complete! +100 XP', 'xp')
  }

  const hideRest = useCallback(() => setRest(null), [])

  return (
    <Page title="Train" subtitle={planned ? `${formatDay(today)} · ${planned.name} day` : `${formatDay(today)} · rest day, train any day below`}>
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1" role="tablist">
        {PROGRAM.map((d) => (
          <button
            key={d.key}
            role="tab"
            aria-selected={d.key === key}
            onClick={() => setKey(d.key)}
            className={`shrink-0 rounded-full px-3.5 py-2 text-sm font-semibold transition ${
              d.key === key ? 'bg-gradient-to-b from-ember to-blood text-white' : 'border border-ash bg-cinder text-smoke'
            }`}
          >
            {['Mon', 'Tue', 'Wed', 'Thu', 'Fri'][d.weekday - 1]} · {d.name}
          </button>
        ))}
      </div>

      <Card
        title={day.name}
        right={
          <span className="text-sm text-smoke">
            {setsToday.length}/{target} sets · 🔥 {streak}
          </span>
        }
      >
        <p className="text-sm text-smoke">{day.focus}</p>
      </Card>

      <div className="space-y-3">
        {day.exercises.map((ex) => (
          <ExerciseCard key={`${key}-${ex.id}`} ex={ex} session={key} day={today} onLogged={() => setRest({ at: Date.now(), secs: restSeconds(ex.rest, ex.phase) })} />
        ))}
      </div>

      <Button variant={finished ? 'ghost' : 'primary'} className="w-full py-3 text-lg" onClick={finish} disabled={!finished && setsToday.length === 0}>
        {finished ? 'Session finished ✓ (tap to undo)' : 'Finish session'}
      </Button>

      <Card title="Rules that stay fixed">
        <ul className="list-disc space-y-1 pl-5 text-sm text-smoke">
          {RULES.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
      </Card>

      {rest && <RestTimer startedAt={rest.at} seconds={rest.secs} onDone={hideRest} />}
    </Page>
  )
}

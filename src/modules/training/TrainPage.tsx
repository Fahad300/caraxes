import { useCallback, useState } from 'react'
import { dayKey, formatDay, weekday } from '../../core/dates'
import { record, remove } from '../../core/log'
import { useLog } from '../../core/useLog'
import { Button, Card, Page } from '../../ui/kit'
import { useToast } from '../../ui/toast'
import { AddExercise } from './AddExercise'
import { ExerciseCard } from './ExerciseCard'
import { effectiveDay, PROGRAM, programDay, programDayByKey, RULES } from './program'
import { RestTimer, restSeconds } from './RestTimer'
import { Elapsed } from './SessionClock'
import { sessionsOn, trainingStreak } from './stats'

export function TrainPage() {
  const log = useLog()
  const toast = useToast()
  const today = dayKey()
  const planned = programDay(weekday(today))
  const [key, setKey] = useState(planned?.key ?? PROGRAM[0].key)
  const [rest, setRest] = useState<{ at: number; secs: number } | null>(null)
  const day = effectiveDay(programDayByKey(key)!, log)
  const session = sessionsOn(log, today).find((s) => s.session === key)
  const started = session?.startedAt
  const finished = session?.finished
  const setsToday = log.of('training.set').filter((s) => s.day === today && s.payload.session === key)
  const target = day.exercises.reduce((n, e) => n + e.sets, 0)
  const streak = trainingStreak(log, today)
  const recent = log
    .of('training.finished')
    .slice(-5)
    .reverse()

  const start = async () => {
    await record('training.started', { session: key })
    toast('Session started. Let the fire in.')
  }

  const finish = async () => {
    if (finished) return remove(finished.id)
    const from = started ?? setsToday[0]?.ts
    const durationMin = from ? Math.max(1, Math.round((Date.now() - Date.parse(from)) / 60000)) : undefined
    await record('training.finished', { session: key, durationMin })
    toast(`Session complete${durationMin ? ` in ${durationMin} min` : ''}! +100 XP`, 'xp')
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
            className={`min-h-11 shrink-0 rounded-full px-3.5 text-sm font-semibold transition ${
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
        {!started && !finished && (
          <Button className="mt-3 w-full py-3 text-lg" onClick={start}>
            Start gym
          </Button>
        )}
        {started && !finished && (
          <div className="mt-3 flex items-center justify-between rounded-xl bg-ember/10 px-3 py-2">
            <span className="text-sm text-flame">Session running</span>
            <span className="font-display text-2xl font-semibold text-bone">
              <Elapsed since={started} />
            </span>
          </div>
        )}
        {finished && (
          <p className="mt-3 rounded-xl bg-moss/10 px-3 py-2 text-sm text-moss">
            Done{finished.payload.durationMin ? ` in ${finished.payload.durationMin} min` : ''}. Well fought.
          </p>
        )}
      </Card>

      <div className="space-y-3">
        {day.exercises.map((ex) => (
          <ExerciseCard key={`${key}-${ex.id}`} ex={ex} session={key} day={today} onLogged={() => setRest({ at: Date.now(), secs: restSeconds(ex.rest, ex.phase) })} />
        ))}
        <AddExercise session={key} />
      </div>

      <Button variant={finished ? 'ghost' : 'primary'} className="w-full py-3 text-lg" onClick={finish} disabled={!finished && setsToday.length === 0}>
        {finished ? 'Session finished ✓ (tap to undo)' : 'Finish session'}
      </Button>

      {recent.length > 0 && (
        <Card title="Recent sessions">
          <ul className="divide-y divide-ash text-sm">
            {recent.map((f) => (
              <li key={f.id} className="flex justify-between py-2">
                <span>
                  {programDayByKey(f.payload.session)?.name ?? f.payload.session}
                  <span className="text-smoke"> · {formatDay(f.day, { weekday: 'short', day: 'numeric', month: 'short' })}</span>
                </span>
                <span className="text-smoke">{f.payload.durationMin ? `${f.payload.durationMin} min` : '—'}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}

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

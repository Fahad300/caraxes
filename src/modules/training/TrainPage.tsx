import { useCallback, useState } from 'react'
import { dayKey, formatDay, weekday } from '../../core/dates'
import { record, remove } from '../../core/log'
import { useLog } from '../../core/useLog'
import { Embers } from '../../ui/Embers'
import { Icon } from '../../ui/icons'
import { Button, Card, Page, Pill } from '../../ui/kit'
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
            className={`flex min-h-14 shrink-0 flex-col items-start justify-center rounded-2xl px-4 text-left transition ${
              d.key === key ? 'btn-fire text-white' : 'panel text-smoke'
            }`}
          >
            <span className="text-[10px] font-bold tracking-[0.14em] uppercase opacity-80">{['Mon', 'Tue', 'Wed', 'Thu', 'Fri'][d.weekday - 1]}</span>
            <span className="text-sm font-bold">{d.name}</span>
          </button>
        ))}
      </div>

      <section className="panel panel-hot animate-rise relative overflow-hidden rounded-[26px] p-5">
        {started && !finished && <Embers count={12} />}
        <div className="relative flex items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl font-extrabold metal-text">{day.name}</h2>
            <p className="mt-0.5 text-sm text-smoke">{day.focus}</p>
          </div>
          <span className="flex items-center gap-1 text-sm font-bold">
            <Icon name="flame" size={16} className={streak ? 'text-ember drop-shadow-[0_0_4px_#ff5a36]' : 'text-smoke'} />
            {streak}
          </span>
        </div>
        <div className="relative mt-4 grid grid-cols-3 gap-2 text-center">
          <div>
            <div className="text-2xl font-extrabold tabular-nums">
              {setsToday.length}
              <span className="text-sm font-semibold text-smoke">/{target}</span>
            </div>
            <div className="text-[10px] font-bold tracking-[0.12em] text-smoke uppercase">Sets</div>
          </div>
          <div>
            <div className="text-2xl font-extrabold tabular-nums">{day.exercises.filter((e) => e.sets).length}</div>
            <div className="text-[10px] font-bold tracking-[0.12em] text-smoke uppercase">Exercises</div>
          </div>
          <div>
            <div className="text-2xl font-extrabold tabular-nums">
              {started && !finished ? <Elapsed since={started} /> : finished?.payload.durationMin ? `${finished.payload.durationMin}m` : '—'}
            </div>
            <div className="text-[10px] font-bold tracking-[0.12em] text-smoke uppercase">Time</div>
          </div>
        </div>
        {!started && !finished && (
          <Button className="relative mt-4 w-full text-lg" icon="play" onClick={start}>
            Start gym
          </Button>
        )}
        {started && !finished && (
          <div className="relative mt-4 flex justify-center">
            <Pill tone="hot">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-ember" /> Session running
            </Pill>
          </div>
        )}
        {finished && (
          <div className="relative mt-4 flex justify-center">
            <Pill tone="good">
              <Icon name="check" size={12} /> Well fought
            </Pill>
          </div>
        )}
      </section>

      <div className="space-y-3">
        {day.exercises.map((ex) => (
          <ExerciseCard key={`${key}-${ex.id}`} ex={ex} session={key} day={today} onLogged={() => setRest({ at: Date.now(), secs: restSeconds(ex.rest, ex.phase) })} />
        ))}
        <AddExercise session={key} />
      </div>

      <Button variant={finished ? 'ghost' : 'primary'} icon={finished ? 'check' : 'stop'} className="w-full text-lg" onClick={finish} disabled={!finished && setsToday.length === 0}>
        {finished ? 'Finished · tap to undo' : 'Finish session'}
      </Button>

      {recent.length > 0 && (
        <Card title="Recent sessions" icon="timer">
          <ul className="divide-y divide-white/5 text-sm">
            {recent.map((f) => (
              <li key={f.id} className="flex justify-between border-white/5 py-2.5">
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

      <Card title="Rules that stay fixed" icon="scroll">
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

import { useCallback, useState } from 'react'
import { dayKey, formatDay, weekday } from '../../core/dates'
import { record, remove } from '../../core/log'
import { useLog } from '../../core/useLog'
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
      <div className="grid grid-cols-5 rounded-[12px] bg-[#1c1c1e] p-[3px]" role="tablist">
        {PROGRAM.map((d) => (
          <button
            key={d.key}
            role="tab"
            aria-selected={d.key === key}
            onClick={() => setKey(d.key)}
            className={`relative min-h-11 rounded-[9px] text-[13px] font-semibold transition duration-200 ${d.key === key ? 'bg-[#636366] text-white shadow-[0_3px_8px_rgb(0_0_0/0.3)]' : 'text-smoke'}`}
          >
            {['Mon', 'Tue', 'Wed', 'Thu', 'Fri'][d.weekday - 1]}
            {d.key === planned?.key && <span className="absolute top-1.5 right-2 h-1.5 w-1.5 rounded-full bg-crimson" />}
          </button>
        ))}
      </div>

      <section className="panel animate-rise rounded-[26px] p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-[14px] bg-gradient-to-b from-[#64d2ff] to-[#0a84ff] text-white">
              <Icon name="blades" size={26} strokeWidth={2} />
            </span>
            <div className="min-w-0">
              <h2 className="text-[22px] leading-tight font-bold tracking-tight text-bone">{day.name}</h2>
              <p className="truncate text-[15px] text-smoke">{day.focus}</p>
            </div>
          </div>
          <span className="flex items-center gap-1 rounded-full bg-[#2c2c2e] px-2.5 py-1 text-[13px] font-semibold text-bone">
            <Icon name="flame" size={14} fill={streak ? '#ff9f0a' : 'none'} className={streak ? 'text-flame' : 'text-smoke'} />
            {streak}
          </span>
        </div>
        <div className="mt-4 grid grid-cols-3 divide-x divide-white/10 rounded-[16px] bg-[#2c2c2e] py-3 text-center">
          <div>
            <div className="text-[13px] text-smoke">Sets</div>
            <div className="text-[22px] font-bold tabular-nums text-[#30d158]">
              {setsToday.length}
              <span className="text-[15px] text-smoke">/{target}</span>
            </div>
          </div>
          <div>
            <div className="text-[13px] text-smoke">Exercises</div>
            <div className="text-[22px] font-bold tabular-nums text-[#64d2ff]">{day.exercises.filter((e) => e.sets).length}</div>
          </div>
          <div>
            <div className="text-[13px] text-smoke">Time</div>
            <div className="text-[22px] font-bold tabular-nums text-flame">
              {started && !finished ? <Elapsed since={started} /> : finished?.payload.durationMin ? `${finished.payload.durationMin}m` : '0:00'}
            </div>
          </div>
        </div>
        {!started && !finished && (
          <Button className="mt-4 w-full" icon="play" onClick={start}>
            Start workout
          </Button>
        )}
        {started && !finished && (
          <div className="mt-4 flex justify-center">
            <Pill tone="hot">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-ember" /> Workout in progress
            </Pill>
          </div>
        )}
        {finished && (
          <div className="mt-4 flex justify-center">
            <Pill tone="good">
              <Icon name="check" size={12} /> Workout complete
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
        {finished ? 'Finished · tap to undo' : 'End workout'}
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

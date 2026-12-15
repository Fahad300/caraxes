import { Link } from 'react-router-dom'
import { dayKey, weekday } from '../../core/dates'
import { useLog } from '../../core/useLog'
import { Icon } from '../../ui/icons'
import { Pill } from '../../ui/kit'
import { effectiveDay, programDay } from './program'
import { Elapsed } from './SessionClock'
import { sessionsOn } from './stats'

export function TrainingTodayCard() {
  const log = useLog()
  const today = dayKey()
  const base = programDay(weekday(today))
  const plan = base && effectiveDay(base, log)
  const session = plan && sessionsOn(log, today).find((s) => s.session === plan.key)
  const done = !!session?.finished
  const running = !!session?.startedAt && !done
  const main = plan?.exercises.filter((e) => e.phase === 'Compound').map((e) => e.name.split(' (')[0])
  return (
    <Link to="/train" className="block">
      <section className="panel animate-rise relative overflow-hidden rounded-[22px] p-4">
        <div className="pointer-events-none absolute -top-10 -right-8 h-40 w-40 rounded-full bg-crimson/15 blur-2xl" />
        <div className="relative flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Icon name="blades" size={16} className="text-crimson" />
              <span className="font-display text-[13px] font-semibold tracking-[0.12em] text-gold uppercase">Today's battle</span>
            </div>
            <h3 className="mt-1 text-2xl font-extrabold tracking-tight">{plan ? plan.name : 'Rest day'}</h3>
            <p className="mt-0.5 truncate text-sm text-smoke">{plan ? main?.join(' · ') : 'Recover. A swim or an easy game suits today.'}</p>
          </div>
          {plan && (done ? <Pill tone="good">Done</Pill> : running ? <Pill tone="hot">Live</Pill> : null)}
        </div>
        {plan && (
          <div className="relative mt-3 flex items-center justify-between">
            <span className="text-sm text-smoke">
              {running ? (
                <span className="text-lg font-extrabold text-bone">
                  <Elapsed since={session!.startedAt!} />
                </span>
              ) : done ? (
                `${session!.sets.length} sets${session!.finished!.payload.durationMin ? ` · ${session!.finished!.payload.durationMin} min` : ''}`
              ) : (
                `${plan.exercises.filter((e) => e.sets).length} exercises`
              )}
            </span>
            <span className="btn-fire inline-flex min-h-11 items-center gap-1.5 rounded-full px-4 text-sm font-bold text-white">
              {done ? 'Review' : running ? 'Continue' : 'Start gym'}
              <Icon name="arrowRight" size={16} />
            </span>
          </div>
        )}
      </section>
    </Link>
  )
}

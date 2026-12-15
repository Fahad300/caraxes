import { Link } from 'react-router-dom'
import { dayKey, weekday } from '../../core/dates'
import { useLog } from '../../core/useLog'
import { Bar, Card } from '../../ui/kit'
import { effectiveDay, programDay } from './program'

export function TrainingTodayCard() {
  const log = useLog()
  const today = dayKey()
  const base = programDay(weekday(today))
  const plan = base && effectiveDay(base, log)
  const done = log.of('training.finished').some((f) => f.day === today)
  const sets = log.of('training.set').filter((s) => s.day === today).length
  const target = plan?.exercises.reduce((n, e) => n + e.sets, 0) ?? 0
  return (
    <Card title="Training" right={<Link to="/train" className="text-sm font-semibold text-ember">Open →</Link>}>
      {plan ? (
        <>
          <p className="mb-2 text-sm">
            <span className="font-semibold text-bone">{plan.name}</span>
            <span className="text-smoke"> · {done ? 'done for today' : `${sets}/${target} sets`}</span>
          </p>
          <Bar value={done ? target : sets} max={target} tone={done ? 'moss' : 'ember'} />
        </>
      ) : (
        <p className="text-sm text-smoke">Rest day. Swimming or an easy game suits it, or train any plan day if you missed one.</p>
      )}
    </Card>
  )
}

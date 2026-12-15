import { Link } from 'react-router-dom'
import { dayKey } from '../../core/dates'
import { useLog } from '../../core/useLog'
import { Card } from '../../ui/kit'
import { dailyWeights, startWeight } from './stats'

export function BodyTodayCard() {
  const log = useLog()
  const latest = dailyWeights(log).at(-1)
  const start = startWeight(log)
  return (
    <Card title="Body" right={<Link to="/body" className="text-sm font-semibold text-ember">Weigh in →</Link>}>
      {latest ? (
        <p className="text-sm text-smoke">
          <b className="font-display text-xl text-bone">{latest.kg} kg</b>
          {start !== undefined && start !== latest.kg && <> · {start > latest.kg ? `${(start - latest.kg).toFixed(1)} kg down` : `${(latest.kg - start).toFixed(1)} kg up`} from start</>}
          {latest.day !== dayKey() && <> · not weighed today</>}
        </p>
      ) : (
        <p className="text-sm text-smoke">No weigh-ins yet. Log one to set your starting point.</p>
      )}
    </Card>
  )
}

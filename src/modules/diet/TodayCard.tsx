import { Link } from 'react-router-dom'
import { dayKey } from '../../core/dates'
import { useLog } from '../../core/useLog'
import { Bar, Card } from '../../ui/kit'
import { targets, totalsByDay } from './targets'

export function DietTodayCard() {
  const log = useLog()
  const t = targets(log)
  const tot = totalsByDay(log).get(dayKey()) ?? { kcal: 0, protein: 0, meals: 0 }
  return (
    <Card title="Diet" right={<Link to="/eat" className="text-sm font-semibold text-ember">Log →</Link>}>
      <div className="grid grid-cols-2 gap-3 text-sm">
        <div>
          <div className="mb-1 text-smoke">
            Protein <b className="text-bone">{tot.protein}</b>/{t.protein} g
          </div>
          <Bar value={tot.protein} max={t.protein} tone={tot.protein >= t.protein ? 'moss' : 'gold'} />
        </div>
        <div>
          <div className="mb-1 text-smoke">
            kcal <b className="text-bone">{tot.kcal}</b>/{t.kcal}
          </div>
          <Bar value={tot.kcal} max={t.kcal} />
        </div>
      </div>
    </Card>
  )
}

import { Link } from 'react-router-dom'
import { dayKey } from '../../core/dates'
import { useLog } from '../../core/useLog'
import { Icon } from '../../ui/icons'
import { CountUp } from '../../ui/kit'
import { dailyWeights, startWeight } from './stats'

export function BodyTodayCard() {
  const log = useLog()
  const latest = dailyWeights(log).at(-1)
  const start = startWeight(log)
  const lost = start !== undefined && latest ? +(start - latest.kg).toFixed(1) : 0
  return (
    <Link to="/body" className="block">
      <section className="panel animate-rise flex items-center justify-between rounded-[26px] p-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="grid h-7 w-7 place-items-center rounded-[8px] bg-gradient-to-b from-[#bf5af2] to-[#8944ab] text-white">
              <Icon name="scale" size={16} strokeWidth={2.2} />
            </span>
            <span className="text-[15px] font-semibold text-smoke">Weight</span>
          </div>
          {latest ? (
            <div className="mt-1 flex items-baseline gap-1">
              <span className="text-[34px] font-bold tracking-tight">
                <CountUp value={latest.kg} decimals={1} />
              </span>
              <span className="text-sm text-smoke">kg</span>
            </div>
          ) : (
            <p className="mt-1 text-sm text-smoke">No weigh-ins yet.</p>
          )}
          {latest && latest.day !== dayKey() && <p className="text-xs text-smoke">Not weighed today</p>}
        </div>
        {lost !== 0 && (
          <div className="text-right">
            <div className={`text-[22px] font-bold ${lost > 0 ? 'text-moss' : 'text-crimson'}`}>{lost > 0 ? `−${lost}` : `+${-lost}`}</div>
            <div className="text-[12px] text-smoke">kg since start</div>
          </div>
        )}
      </section>
    </Link>
  )
}

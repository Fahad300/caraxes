import { Link } from 'react-router-dom'
import { dayKey, formatDay, weekday } from '../core/dates'
import { useModules } from '../core/modules'
import { useLog } from '../core/useLog'
import { targets, totalsByDay } from '../modules/diet/targets'
import { Dragon } from '../modules/rewards/Dragon'
import { useRewards } from '../modules/rewards/useRewards'
import { effectiveDay, programDay } from '../modules/training/program'
import { Icon } from '../ui/icons'
import { CountUp, Page } from '../ui/kit'
import { SyncBadge } from './SyncBadge'
import { Timeline } from './Timeline'

function greeting() {
  const h = new Date().getHours()
  return h < 5 ? 'Night watch' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'
}

const RING_COLORS = {
  protein: ['#ff2d55', '#ff6482'],
  kcal: ['#a4ff00', '#30d158'],
  sets: ['#00c7ff', '#64d2ff'],
} as const

function ConcentricRings({ rings, size = 156 }: { rings: { key: keyof typeof RING_COLORS; value: number; max: number }[]; size?: number }) {
  const stroke = 18
  const gap = 3
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="shrink-0 -rotate-90" aria-hidden>
      <defs>
        {rings.map((r) => (
          <linearGradient key={r.key} id={`rg-${r.key}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={RING_COLORS[r.key][0]} />
            <stop offset="100%" stopColor={RING_COLORS[r.key][1]} />
          </linearGradient>
        ))}
      </defs>
      {rings.map((r, i) => {
        const radius = size / 2 - stroke / 2 - i * (stroke + gap)
        const c = 2 * Math.PI * radius
        const pct = Math.min(1, r.max ? r.value / r.max : 0)
        return (
          <g key={r.key}>
            <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke={RING_COLORS[r.key][0]} strokeOpacity={0.22} strokeWidth={stroke} />
            <circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke={`url(#rg-${r.key})`}
              strokeWidth={stroke}
              strokeLinecap="round"
              strokeDasharray={c}
              strokeDashoffset={c * (1 - pct)}
              style={{ transition: 'stroke-dashoffset 1s cubic-bezier(.2,.8,.2,1)' }}
            />
          </g>
        )
      })}
    </svg>
  )
}

function Rings() {
  const log = useLog()
  const today = dayKey()
  const t = targets(log)
  const tot = totalsByDay(log).get(today) ?? { kcal: 0, protein: 0, meals: 0 }
  const base = programDay(weekday(today))
  const plan = base && effectiveDay(base, log)
  const target = plan?.exercises.reduce((n, e) => n + e.sets, 0) ?? 0
  const sets = log.of('training.set').filter((s) => s.day === today).length
  const rows = [
    { key: 'protein' as const, label: 'Protein', value: tot.protein, max: t.protein, unit: 'G', to: '/eat' },
    { key: 'kcal' as const, label: 'Calories', value: tot.kcal, max: t.kcal, unit: 'KCAL', to: '/eat' },
    { key: 'sets' as const, label: 'Sets', value: sets, max: target, unit: plan ? 'SETS' : 'REST', to: '/train' },
  ]
  return (
    <section className="panel animate-rise rounded-[26px] p-4">
      <h2 className="mb-3 text-[17px] font-semibold text-bone">Activity rings</h2>
      <div className="flex items-center gap-5">
        <ConcentricRings rings={rows.map((r) => ({ key: r.key, value: r.value, max: r.max || 1 }))} />
        <ul className="min-w-0 flex-1 space-y-2.5">
          {rows.map((r) => (
            <li key={r.key}>
              <Link to={r.to} className="block">
                <div className="text-[15px] font-semibold text-bone">{r.label}</div>
                <div className="text-[22px] leading-tight font-bold tabular-nums" style={{ color: RING_COLORS[r.key][0] }}>
                  <CountUp value={r.value} />
                  {r.max > 0 && <span>/{r.max}</span>}
                  <span className="ml-0.5 text-[15px]">{r.unit}</span>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

const STREAK_TINT = ['#ff9f0a', '#ff2d55', '#ffd60a']

export function TodayPage() {
  const modules = useModules()
  const r = useRewards()
  const today = dayKey()
  const xpToday = r.xpByDay.get(today) ?? 0
  return (
    <Page title="Today" subtitle={formatDay(today, { weekday: 'long', day: 'numeric', month: 'long' })} action={<SyncBadge />}>
      <Link to="/lair" className="block">
        <section className="panel animate-rise flex items-center gap-3 rounded-[26px] p-3 pr-4">
          <div className="grid h-[84px] w-[84px] shrink-0 place-items-center overflow-hidden rounded-[22px] bg-[radial-gradient(circle_at_50%_70%,#5a1020,#1c1c1e_75%)]">
            <Dragon stage={r.stage.index} size={104} progress={r.into / r.span} />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-[13px] font-medium text-smoke">{greeting()}</div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-[22px] font-bold tracking-tight text-bone">{r.stage.name}</span>
              <span className="text-[15px] font-semibold text-smoke">Lv {r.level}</span>
            </div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#3a3a3c]">
              <div className="h-full rounded-full bg-gradient-to-r from-[#ff2d55] to-[#ff9f0a] transition-[width] duration-700" style={{ width: `${Math.round((r.into / r.span) * 100)}%` }} />
            </div>
            <div className="mt-1 flex justify-between text-[12px] text-smoke tabular-nums">
              <span>+{xpToday} XP today</span>
              <span>
                {r.into}/{r.span}
              </span>
            </div>
          </div>
          <Icon name="chevronRight" size={18} className="shrink-0 text-smoke/70" />
        </section>
      </Link>

      <div className="grid grid-cols-3 gap-3">
        {r.streaks.map((s, i) => (
          <div key={s.id} className="panel animate-rise rounded-[20px] p-3">
            <Icon name="flame" size={20} fill={s.days ? STREAK_TINT[i % 3] : 'none'} style={{ color: s.days ? STREAK_TINT[i % 3] : '#8e8e93' }} />
            <div className="mt-1.5 text-[26px] leading-none font-bold tabular-nums text-bone">{s.days}</div>
            <div className="mt-1 text-[12px] font-medium text-smoke">{s.name.replace(' flame', '')} streak</div>
          </div>
        ))}
      </div>

      <Rings />
      {modules.map((m) => m.TodayCard && <m.TodayCard key={m.id} />)}
      <Timeline />
    </Page>
  )
}

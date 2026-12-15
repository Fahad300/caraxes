import { Link } from 'react-router-dom'
import { dayKey, formatDay, weekday } from '../core/dates'
import { useModules } from '../core/modules'
import { useLog } from '../core/useLog'
import { targets, totalsByDay } from '../modules/diet/targets'
import { Dragon } from '../modules/rewards/Dragon'
import { useRewards } from '../modules/rewards/useRewards'
import { effectiveDay, programDay } from '../modules/training/program'
import { Embers } from '../ui/Embers'
import { Icon } from '../ui/icons'
import { Bar, CountUp, Page, Ring } from '../ui/kit'
import { SyncBadge } from './SyncBadge'
import { Timeline } from './Timeline'

function greeting() {
  const h = new Date().getHours()
  return h < 5 ? 'Night watch' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'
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
  const items = [
    { label: 'Protein', value: tot.protein, max: t.protein, unit: 'g', tone: tot.protein >= t.protein ? ('moss' as const) : ('gold' as const), to: '/eat' },
    { label: 'Calories', value: tot.kcal, max: t.kcal, unit: 'kcal', tone: 'ember' as const, to: '/eat' },
    { label: 'Sets', value: sets, max: target || 1, unit: plan ? `of ${target}` : 'rest day', tone: 'ember' as const, to: '/train' },
  ]
  return (
    <section className="panel animate-rise grid grid-cols-3 gap-1 rounded-[22px] px-2 py-4">
      {items.map((it) => (
        <Link key={it.label} to={it.to} className="flex flex-col items-center">
          <Ring value={it.value} max={it.max} size={96} stroke={8} tone={it.tone}>
            <div>
              <div className="text-xl leading-none font-extrabold tabular-nums">
                <CountUp value={it.value} />
              </div>
              <div className="mt-0.5 text-[10px] text-smoke">{it.unit}</div>
            </div>
          </Ring>
          <span className="mt-2 text-[10px] font-bold tracking-[0.14em] text-smoke uppercase">{it.label}</span>
        </Link>
      ))}
    </section>
  )
}

export function TodayPage() {
  const modules = useModules()
  const r = useRewards()
  const today = dayKey()
  const xpToday = r.xpByDay.get(today) ?? 0
  return (
    <Page title="Caraxes" subtitle={`${greeting()} · ${formatDay(today)}`} action={<SyncBadge />}>
      <Link to="/lair" className="block">
        <section className="panel panel-hot animate-rise relative overflow-hidden rounded-[26px] p-4">
          <Embers count={10} />
          <div className="relative flex items-center gap-2">
            <div className="-my-2 -ml-3 shrink-0">
              <Dragon stage={r.stage.index} size={170} progress={r.into / r.span} />
            </div>
            <div className="min-w-0 flex-1">
              <div className="font-display text-sm font-semibold tracking-[0.18em] uppercase gold-text">{r.stage.name}</div>
              <div className="flex items-baseline gap-1.5">
                <span className="text-[11px] font-bold tracking-widest text-smoke uppercase">Lv</span>
                <span className="text-5xl leading-none font-extrabold tracking-tight">
                  <CountUp value={r.level} />
                </span>
              </div>
              <div className="mt-2 mb-1.5 flex justify-between text-[11px] text-smoke">
                <span className="font-semibold text-flame">+{xpToday} XP today</span>
                <span className="tabular-nums">
                  {r.into}/{r.span}
                </span>
              </div>
              <Bar value={r.into} max={r.span} tone="gold" />
            </div>
          </div>
          <div className="relative mt-3 grid grid-cols-3 gap-2">
            {r.streaks.map((s) => (
              <div key={s.id} className="rounded-2xl bg-black/30 px-2 py-2 text-center">
                <div className="flex items-center justify-center gap-1 text-lg font-extrabold">
                  <Icon name="flame" size={16} className={s.days ? 'text-ember drop-shadow-[0_0_4px_#ff5a36]' : 'text-smoke'} />
                  {s.days}
                </div>
                <div className="text-[9px] font-bold tracking-[0.12em] text-smoke uppercase">{s.name.replace(' flame', '')}</div>
              </div>
            ))}
          </div>
        </section>
      </Link>
      <Rings />
      {modules.map((m) => m.TodayCard && <m.TodayCard key={m.id} />)}
      <Timeline />
    </Page>
  )
}

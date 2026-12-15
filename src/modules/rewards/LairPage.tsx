import { formatDay } from '../../core/dates'
import { Icon } from '../../ui/icons'
import { Bar, Card, CountUp, Page } from '../../ui/kit'
import { Dragon } from './Dragon'
import { STAGES, xpForLevel } from './levels'
import { useRewards } from './useRewards'

export function LairPage() {
  const r = useRewards()
  const next = STAGES[r.stage.index + 1]
  const stageStart = xpForLevel(r.stage.minLevel)
  const stageEnd = next ? xpForLevel(next.minLevel) : undefined
  const stageProgress = stageEnd ? (r.xp - stageStart) / (stageEnd - stageStart) : 1
  const earned = r.achievements.filter((a) => a.day)
  const recent = [...r.grants].reverse().slice(0, 12)

  return (
    <Page title="Lair" subtitle={`${earned.length}/${r.achievements.length} achievements`}>
      <section className="panel animate-rise overflow-hidden rounded-[26px] bg-[radial-gradient(90%_60%_at_50%_35%,#4a0f1c,#1c1c1e_70%)] px-4 pt-2 pb-5 text-center">
                <div className="relative flex justify-center">
          <Dragon stage={r.stage.index} progress={stageProgress} size={340} />
        </div>
        <h2 className="-mt-2 text-[28px] font-bold tracking-tight">{r.stage.name}</h2>
        <p className="relative mb-4 text-sm text-smoke">{r.stage.blurb}</p>
        <div className="relative mb-1.5 flex items-end justify-between">
          <span className="flex items-baseline gap-1">
            <span className="text-[15px] font-semibold text-smoke">Level</span>
            <span className="text-[28px] leading-none font-bold">
              <CountUp value={r.level} />
            </span>
          </span>
          <span className="text-sm text-smoke tabular-nums">
            {r.into.toLocaleString()} / {r.span.toLocaleString()} XP
          </span>
        </div>
        <Bar value={r.into} max={r.span} tone="ember" />
        {next && (
          <p className="relative mt-3 text-xs text-smoke">
            <span className="font-semibold text-flame">{next.name}</span> at level {next.minLevel} · {(stageEnd! - r.xp).toLocaleString()} XP to go
          </p>
        )}
      </section>

      <div className="grid grid-cols-3 gap-3">
        {r.streaks.map((s, i) => (
          <div key={s.id} className="panel animate-rise rounded-[20px] p-3">
            <Icon name="flame" size={20} fill={s.days ? ['#ff9f0a', '#ff2d55', '#ffd60a'][i % 3] : 'none'} style={{ color: s.days ? ['#ff9f0a', '#ff2d55', '#ffd60a'][i % 3] : '#8e8e93' }} />
            <div className="mt-1.5 text-[26px] leading-none font-bold">
              <CountUp value={s.days} />
            </div>
            <div className="mt-1 text-[12px] font-medium text-smoke">{s.name}</div>
          </div>
        ))}
      </div>

      <Card title="Achievements" icon="trophy">
        <ul className="grid grid-cols-2 gap-2">
          {r.achievements.map((a) => (
            <li
              key={a.id}
              className="rounded-[18px] bg-[#2c2c2e] p-3"
            >
              <div
                className={`mb-2 grid h-10 w-10 place-items-center rounded-full ${
                  a.day ? 'bg-gradient-to-b from-[#ffd60a] to-[#ff9f0a] text-black' : 'bg-white/8 text-smoke/60'
                }`}
                aria-hidden
              >
                <Icon name={a.day ? a.icon : 'lock'} size={20} />
              </div>
              <div className={`text-[15px] font-semibold ${a.day ? 'text-bone' : 'text-smoke'}`}>{a.name}</div>
              <div className="text-[12px] text-smoke">{a.day ? `Earned ${formatDay(a.day, { day: 'numeric', month: 'short' })}` : a.description}</div>
            </li>
          ))}
        </ul>
      </Card>

      <Card title="Recent XP" icon="spark" right={<span className="text-sm text-smoke tabular-nums">{r.xp.toLocaleString()} total</span>}>
        {recent.length === 0 ? (
          <p className="text-sm text-smoke">Log a set, a meal or a weigh-in to earn your first XP.</p>
        ) : (
          <ul className="divide-y divide-white/5 text-sm">
            {recent.map((g) => (
              <li key={g.id} className="flex justify-between py-2.5">
                <span>
                  {g.reason} <span className="text-smoke">· {formatDay(g.day, { day: 'numeric', month: 'short' })}</span>
                </span>
                <b className="font-semibold text-flame tabular-nums">+{g.xp}</b>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </Page>
  )
}

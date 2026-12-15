import { formatDay } from '../../core/dates'
import { Embers } from '../../ui/Embers'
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
      <section className="panel panel-hot animate-rise relative overflow-hidden rounded-[28px] px-4 pt-2 pb-5 text-center">
        <Embers count={22} />
        <div className="relative flex justify-center">
          <Dragon stage={r.stage.index} progress={stageProgress} size={340} />
        </div>
        <h2 className="relative -mt-2 font-display text-3xl font-extrabold tracking-wide metal-text">{r.stage.name}</h2>
        <p className="relative mb-4 text-sm text-smoke">{r.stage.blurb}</p>
        <div className="relative mb-1.5 flex items-end justify-between">
          <span className="flex items-baseline gap-1">
            <span className="text-[11px] font-bold tracking-widest text-smoke uppercase">Level</span>
            <span className="text-3xl leading-none font-extrabold">
              <CountUp value={r.level} />
            </span>
          </span>
          <span className="text-sm text-smoke tabular-nums">
            {r.into.toLocaleString()} / {r.span.toLocaleString()} XP
          </span>
        </div>
        <Bar value={r.into} max={r.span} tone="gold" />
        {next && (
          <p className="relative mt-3 text-xs text-smoke">
            <span className="gold-text font-semibold">{next.name}</span> at level {next.minLevel} · {(stageEnd! - r.xp).toLocaleString()} XP to go
          </p>
        )}
      </section>

      <div className="grid grid-cols-3 gap-2">
        {r.streaks.map((s) => (
          <div key={s.id} className="panel animate-rise rounded-2xl p-3 text-center">
            <Icon name="flame" size={22} className={`mx-auto ${s.days ? 'text-ember drop-shadow-[0_0_6px_#ff5a36]' : 'text-smoke'}`} />
            <div className="mt-1 text-3xl leading-none font-extrabold">
              <CountUp value={s.days} />
            </div>
            <div className="mt-1 text-[9px] font-bold tracking-[0.12em] text-smoke uppercase">{s.name}</div>
          </div>
        ))}
      </div>

      <Card title="Achievements" icon="trophy">
        <ul className="grid grid-cols-2 gap-2">
          {r.achievements.map((a) => (
            <li
              key={a.id}
              className={`rounded-2xl border p-3 ${a.day ? 'border-amber/35 bg-gradient-to-b from-amber/15 to-transparent' : 'border-white/5 bg-black/25'}`}
            >
              <div
                className={`mb-2 grid h-10 w-10 place-items-center rounded-full ${
                  a.day ? 'bg-gradient-to-b from-amber to-[#a0561a] text-abyss shadow-[0_0_14px_rgb(242_163_58/0.45)]' : 'bg-white/5 text-smoke/50'
                }`}
                aria-hidden
              >
                <Icon name={a.day ? a.icon : 'lock'} size={20} />
              </div>
              <div className={`text-sm font-bold ${a.day ? 'text-bone' : 'text-smoke'}`}>{a.name}</div>
              <div className="text-xs text-smoke">{a.day ? `Earned ${formatDay(a.day, { day: 'numeric', month: 'short' })}` : a.description}</div>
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
              <li key={g.id} className="flex justify-between py-1.5">
                <span>
                  {g.reason} <span className="text-smoke">· {formatDay(g.day, { day: 'numeric', month: 'short' })}</span>
                </span>
                <b className="text-flame tabular-nums">+{g.xp}</b>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </Page>
  )
}

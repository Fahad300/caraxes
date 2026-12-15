import { formatDay } from '../../core/dates'
import { Bar, Card, Page } from '../../ui/kit'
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
      <Card className="text-center">
        <div className="flex justify-center">
          <Dragon stage={r.stage.index} progress={stageProgress} size={300} />
        </div>
        <h2 className="font-display text-2xl font-semibold text-gold">{r.stage.name}</h2>
        <p className="mb-3 text-sm text-smoke">{r.stage.blurb}</p>
        <div className="mb-1 flex justify-between text-sm">
          <span className="font-semibold">Level {r.level}</span>
          <span className="text-smoke">
            {r.into} / {r.span} XP
          </span>
        </div>
        <Bar value={r.into} max={r.span} tone="gold" />
        {next && (
          <p className="mt-2 text-xs text-smoke">
            {next.name} at level {next.minLevel} · {(stageEnd! - r.xp).toLocaleString()} XP to go
          </p>
        )}
      </Card>

      <div className="grid grid-cols-2 gap-2">
        {r.streaks.map((s) => (
          <div key={s.id} className="rounded-2xl border border-ash bg-coal p-3">
            <div className="text-xs uppercase tracking-wider text-smoke">{s.name}</div>
            <div className="font-display text-3xl font-semibold">
              🔥 {s.days}
              <span className="ml-1 text-sm text-smoke">days</span>
            </div>
          </div>
        ))}
      </div>

      <Card title="Achievements">
        <ul className="grid grid-cols-2 gap-2">
          {r.achievements.map((a) => (
            <li key={a.id} className={`rounded-xl border p-2.5 ${a.day ? 'border-gold/40 bg-gold/10' : 'border-ash bg-cinder opacity-55'}`}>
              <div className="text-2xl" aria-hidden>
                {a.day ? a.icon : '🔒'}
              </div>
              <div className="text-sm font-semibold">{a.name}</div>
              <div className="text-xs text-smoke">{a.day ? `Earned ${formatDay(a.day, { day: 'numeric', month: 'short' })}` : a.description}</div>
            </li>
          ))}
        </ul>
      </Card>

      <Card title="Recent XP" right={<span className="text-sm text-smoke">{r.xp.toLocaleString()} total</span>}>
        {recent.length === 0 ? (
          <p className="text-sm text-smoke">Log a set, a meal or a weigh-in to earn your first XP.</p>
        ) : (
          <ul className="divide-y divide-ash text-sm">
            {recent.map((g) => (
              <li key={g.id} className="flex justify-between py-1.5">
                <span>
                  {g.reason} <span className="text-smoke">· {formatDay(g.day, { day: 'numeric', month: 'short' })}</span>
                </span>
                <b className="text-flame">+{g.xp}</b>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </Page>
  )
}

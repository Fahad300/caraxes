import { Link } from 'react-router-dom'
import { dayKey, formatDay } from '../core/dates'
import { useModules } from '../core/modules'
import { Dragon } from '../modules/rewards/Dragon'
import { useRewards } from '../modules/rewards/useRewards'
import { Bar, Card, Page } from '../ui/kit'
import { SyncBadge } from './SyncBadge'
import { Timeline } from './Timeline'

function greeting() {
  const h = new Date().getHours()
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'
}

export function TodayPage() {
  const modules = useModules()
  const r = useRewards()
  const today = dayKey()
  const xpToday = r.xpByDay.get(today) ?? 0
  return (
    <Page
      title="Caraxes"
      subtitle={`${greeting()} · ${formatDay(today)}`}
      action={
        <div className="flex items-center gap-2">
          <SyncBadge />
          <Link to="/settings" aria-label="Settings" className="grid h-10 w-10 place-items-center rounded-full border border-ash bg-cinder text-lg">
            ⚙︎
          </Link>
        </div>
      }
    >
      <Link to="/lair" className="block">
        <Card className="flex items-center gap-3">
          <div className="shrink-0">
            <Dragon stage={r.stage.index} size={120} />
          </div>
          <div className="min-w-0 flex-1">
            <div className="font-display text-lg font-semibold text-gold">
              {r.stage.name} · Lv {r.level}
            </div>
            <div className="mb-1.5 text-xs text-smoke">
              +{xpToday} XP today · {r.into}/{r.span} to next level
            </div>
            <Bar value={r.into} max={r.span} tone="gold" />
            <div className="mt-2 flex gap-3 text-xs text-smoke">
              {r.streaks.map((s) => (
                <span key={s.id}>
                  🔥 {s.days} {s.name.split(' ')[0].toLowerCase()}
                </span>
              ))}
            </div>
          </div>
        </Card>
      </Link>
      {modules.map((m) => m.TodayCard && <m.TodayCard key={m.id} />)}
      <Timeline />
    </Page>
  )
}

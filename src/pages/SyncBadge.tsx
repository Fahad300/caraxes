import { Link } from 'react-router-dom'
import { useSync } from '../core/sync/useSync'
import { Icon } from '../ui/icons'

const LABEL = {
  off: { dot: 'bg-smoke/50', text: 'Local' },
  idle: { dot: 'bg-moss shadow-[0_0_6px_#5fd08a]', text: 'Synced' },
  syncing: { dot: 'bg-amber animate-pulse', text: 'Syncing' },
  pending: { dot: 'bg-amber', text: 'Saving' },
  offline: { dot: 'bg-smoke', text: 'Offline' },
  error: { dot: 'bg-crimson shadow-[0_0_6px_#e0243c]', text: 'Sync error' },
} as const

export function SyncBadge() {
  const { status } = useSync()
  const l = LABEL[status]
  return (
    <Link to="/settings" className="flex min-h-11 items-center gap-2 rounded-full bg-[#1c1c1e] px-3 text-[13px] font-medium text-smoke">
      <span className={`h-2 w-2 rounded-full ${l.dot}`} />
      {l.text}
      <Icon name="gear" size={16} className="text-bone/80" />
    </Link>
  )
}

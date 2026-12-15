import { Link } from 'react-router-dom'
import { useSync } from '../core/sync/useSync'

const LABEL = {
  off: { dot: 'bg-smoke/50', text: 'Not synced' },
  idle: { dot: 'bg-moss', text: 'Synced' },
  syncing: { dot: 'bg-gold animate-pulse', text: 'Syncing' },
  pending: { dot: 'bg-gold', text: 'Saving' },
  offline: { dot: 'bg-smoke', text: 'Offline' },
  error: { dot: 'bg-blood', text: 'Sync error' },
} as const

export function SyncBadge() {
  const { status } = useSync()
  const l = LABEL[status]
  return (
    <Link to="/settings" className="flex items-center gap-1.5 rounded-full border border-ash bg-cinder px-2.5 py-1 text-xs text-smoke">
      <span className={`h-2 w-2 rounded-full ${l.dot}`} />
      {l.text}
    </Link>
  )
}

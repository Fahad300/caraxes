import { db, getLocal, setLocal } from './db'
import { dayKey } from './dates'
import type { AppEvent, EventMap, EventType, StoredEvent } from './events'
import { newId } from './ids'

let deviceId: string | undefined

async function getDeviceId(): Promise<string> {
  if (deviceId) return deviceId
  let id = await getLocal<string>('deviceId')
  if (!id) {
    id = newId().split('-')[1]
    await setLocal('deviceId', id)
  }
  deviceId = id
  return id
}

const listeners = new Set<() => void>()
/** Called after every local write, used to schedule a sync. */
export function onRecord(fn: () => void): () => void {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

/** Append an event to the log. `day` defaults to the local day of `at`. */
export async function record<K extends EventType>(
  type: K,
  payload: EventMap[K],
  opts: { at?: Date; day?: string } = {},
): Promise<AppEvent<K>> {
  const at = opts.at ?? new Date()
  const event = {
    id: newId(at),
    type,
    ts: at.toISOString(),
    day: opts.day ?? dayKey(at),
    device: await getDeviceId(),
    payload,
  } as AppEvent<K>
  await db.events.add({ ...event, synced: 0 } as StoredEvent)
  listeners.forEach((fn) => fn())
  return event
}

/** Hide an event. The original stays in the log so sync can never resurrect it. */
export function remove(target: string) {
  return record('core.deleted', { target })
}

export function setSetting(key: string, value: unknown) {
  return record('core.setting', { key, value })
}

/** Drops tombstoned events and the tombstones themselves; sorts by time. */
export function visible(events: readonly AppEvent[]): AppEvent[] {
  const deleted = new Set<string>()
  for (const e of events) if (e.type === 'core.deleted') deleted.add(e.payload.target)
  return events
    .filter((e) => e.type !== 'core.deleted' && !deleted.has(e.id))
    .sort((a, b) => (a.ts < b.ts ? -1 : a.ts > b.ts ? 1 : a.id < b.id ? -1 : 1))
}

/** Newest value per setting key. */
export function settingsFrom(events: readonly AppEvent[]): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  for (const e of events) if (e.type === 'core.setting') out[e.payload.key] = e.payload.value
  return out
}

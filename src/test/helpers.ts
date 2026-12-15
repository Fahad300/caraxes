import type { AppEvent, EventMap, EventType } from '../core/events'
import { settingsFrom, visible } from '../core/log'
import type { LogView } from '../core/useLog'
import '../modules/body/events'
import '../modules/diet/events'
import '../modules/training/events'

let n = 0
export function ev<K extends EventType>(type: K, day: string, payload: EventMap[K], device = 'test'): AppEvent<K> {
  n++
  const ts = `${day}T10:00:${String(n % 60).padStart(2, '0')}.${String(n).padStart(3, '0').slice(-3)}Z`
  return { id: `${day}-${String(n).padStart(6, '0')}`, type, ts, day, device, payload } as AppEvent<K>
}

/** Same shape as the app's LogView, built from a plain list. */
export function logOf(events: AppEvent[]): LogView {
  const vis = visible(events)
  const settings = settingsFrom(vis)
  return {
    ready: true,
    events: vis,
    of: (<K extends EventType>(type: K) => vis.filter((e) => e.type === type) as AppEvent<K>[]) as LogView['of'],
    settings,
    setting: <T,>(key: string, fallback: T) => (key in settings ? (settings[key] as T) : fallback),
  }
}

import { useLiveQuery } from 'dexie-react-hooks'
import { createContext, useContext, useMemo, type ReactNode } from 'react'
import { db } from './db'
import type { AppEvent, EventType } from './events'
import { settingsFrom, visible } from './log'

export interface LogView {
  ready: boolean
  /** Visible events, oldest first. */
  events: AppEvent[]
  of<K extends EventType>(type: K): AppEvent<K>[]
  settings: Record<string, unknown>
  setting<T>(key: string, fallback: T): T
}

const LogContext = createContext<LogView | null>(null)

export function LogProvider({ children }: { children: ReactNode }) {
  const raw = useLiveQuery(() => db.events.toArray(), [])
  const view = useMemo<LogView>(() => {
    const events = visible(raw ?? [])
    const byType = new Map<string, AppEvent[]>()
    for (const e of events) {
      const list = byType.get(e.type) ?? []
      list.push(e)
      byType.set(e.type, list)
    }
    const settings = settingsFrom(events)
    return {
      ready: raw !== undefined,
      events,
      of: <K extends EventType>(type: K) => (byType.get(type) ?? []) as AppEvent<K>[],
      settings,
      setting: <T,>(key: string, fallback: T) => (key in settings ? (settings[key] as T) : fallback),
    }
  }, [raw])
  return <LogContext.Provider value={view}>{children}</LogContext.Provider>
}

export function useLog(): LogView {
  const v = useContext(LogContext)
  if (!v) throw new Error('useLog must be used inside LogProvider')
  return v
}

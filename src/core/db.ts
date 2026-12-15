import Dexie, { type Table } from 'dexie'
import type { StoredEvent } from './events'

/** Device-only values that must never sync (sync token, device id). */
export interface LocalRow {
  key: string
  value: unknown
}

class CaraxesDB extends Dexie {
  events!: Table<StoredEvent, string>
  local!: Table<LocalRow, string>

  constructor() {
    super('caraxes')
    this.version(1).stores({
      events: 'id, type, day, ts, synced',
      local: 'key',
    })
  }
}

export const db = new CaraxesDB()

export async function getLocal<T>(key: string): Promise<T | undefined> {
  return (await db.local.get(key))?.value as T | undefined
}

export async function setLocal(key: string, value: unknown): Promise<void> {
  await db.local.put({ key, value })
}

/** Ask the browser not to evict our storage. Best effort. */
export async function requestPersistence(): Promise<boolean> {
  try {
    if (navigator.storage?.persisted && (await navigator.storage.persisted())) return true
    return (await navigator.storage?.persist?.()) ?? false
  } catch {
    return false
  }
}

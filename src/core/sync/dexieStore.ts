import { db, getLocal, setLocal } from '../db'
import type { AppEvent, StoredEvent } from '../events'
import type { LocalStore } from './engine'

export const dexieStore: LocalStore = {
  all: () => db.events.toArray(),
  async addRemote(events: AppEvent[]) {
    await db.events.bulkPut(events.map((e) => ({ ...e, synced: 1 }) as StoredEvent))
  },
  async markSynced(ids: string[]) {
    if (ids.length) await db.events.where('id').anyOf(ids).modify({ synced: 1 })
  },
  getVersions: async () => (await getLocal<Record<string, string>>('sync.versions')) ?? {},
  setVersions: (v) => setLocal('sync.versions', v),
}

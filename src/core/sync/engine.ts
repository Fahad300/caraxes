import { monthOf } from '../dates'
import type { AppEvent } from '../events'
import { SyncConflict, type SyncAdapter } from './adapter'
import { mergeEvents, toWire } from './merge'

/** What the engine needs from on-device storage. Dexie in the app, a Map in tests. */
export interface LocalStore {
  all(): Promise<(AppEvent & { synced: 0 | 1 })[]>
  /** Adds events that came from elsewhere, already marked synced. */
  addRemote(events: AppEvent[]): Promise<void>
  markSynced(ids: string[]): Promise<void>
  getVersions(): Promise<Record<string, string>>
  setVersions(v: Record<string, string>): Promise<void>
}

export interface SyncResult {
  pulled: number
  pushed: number
  buckets: number
}

const bucketOf = (e: AppEvent) => monthOf(e.day)

/**
 * Two-way sync. For every month that changed locally or remotely: read the
 * remote file, merge by id, store what was new here, write back what was new
 * there. A conflicting write (another device wrote first) is retried.
 */
export async function runSync(local: LocalStore, remote: SyncAdapter): Promise<SyncResult> {
  const [remoteVersions, knownVersions, mine] = await Promise.all([remote.list(), local.getVersions(), local.all()])
  const localByBucket = new Map<string, (AppEvent & { synced: 0 | 1 })[]>()
  for (const e of mine) {
    const b = bucketOf(e)
    const list = localByBucket.get(b) ?? []
    list.push(e)
    localByBucket.set(b, list)
  }

  const buckets = new Set<string>()
  for (const [b, v] of remoteVersions) if (knownVersions[b] !== v) buckets.add(b)
  for (const [b, list] of localByBucket) if (list.some((e) => !e.synced) || !remoteVersions.has(b)) buckets.add(b)

  const result: SyncResult = { pulled: 0, pushed: 0, buckets: buckets.size }
  const versions = { ...knownVersions }

  for (const bucket of [...buckets].sort()) {
    const localEvents = localByBucket.get(bucket) ?? []
    for (let attempt = 0; ; attempt++) {
      const exists = remoteVersions.has(bucket) || attempt > 0
      const current: { events: AppEvent[]; version: string | undefined } = exists
        ? await remote.read(bucket)
        : { events: [], version: undefined }
      const localIds = new Set(localEvents.map((e) => e.id))
      const remoteIds = new Set(current.events.map((e) => e.id))

      const incoming = current.events.filter((e) => !localIds.has(e.id))
      if (incoming.length) {
        await local.addRemote(incoming)
        result.pulled += incoming.length
        incoming.forEach((e) => localIds.add(e.id))
      }

      const outgoing = localEvents.filter((e) => !remoteIds.has(e.id))
      if (!outgoing.length) {
        if (current.version) versions[bucket] = current.version
        break
      }
      try {
        const merged = mergeEvents(current.events, localEvents.map(toWire))
        versions[bucket] = await remote.write(bucket, merged, current.version)
        result.pushed += outgoing.length
        break
      } catch (err) {
        if (err instanceof SyncConflict && attempt < 3) continue
        throw err
      }
    }
    await local.markSynced(localEvents.filter((e) => !e.synced).map((e) => e.id))
  }

  await local.setVersions(versions)
  return result
}

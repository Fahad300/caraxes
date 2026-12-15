import { describe, expect, it } from 'vitest'
import type { AppEvent } from '../events'
import { ev } from '../../test/helpers'
import { SyncConflict, type SyncAdapter } from './adapter'
import { runSync, type LocalStore } from './engine'
import { mergeEvents, parseBucket, serializeBucket } from './merge'

class MemoryRemote implements SyncAdapter {
  files = new Map<string, { events: AppEvent[]; version: string }>()
  private v = 0
  /** Simulates another device writing between our read and write. */
  interfereOnce?: (bucket: string) => void

  async list() {
    return new Map([...this.files].map(([b, f]) => [b, f.version]))
  }
  async read(bucket: string) {
    const f = this.files.get(bucket)
    if (!f) throw new Error('404')
    return { events: [...f.events], version: f.version }
  }
  async write(bucket: string, events: AppEvent[], version: string | undefined) {
    if (this.interfereOnce) {
      const fn = this.interfereOnce
      this.interfereOnce = undefined
      fn(bucket)
    }
    if (this.files.get(bucket)?.version !== version) throw new SyncConflict(bucket)
    const next = `v${++this.v}`
    // Round-trip through the file format to prove it's lossless.
    this.files.set(bucket, { events: parseBucket(serializeBucket(bucket, events)), version: next })
    return next
  }
}

class MemoryLocal implements LocalStore {
  events = new Map<string, AppEvent & { synced: 0 | 1 }>()
  versions: Record<string, string> = {}
  add(...list: AppEvent[]) {
    for (const e of list) this.events.set(e.id, { ...e, synced: 0 })
  }
  async all() {
    return [...this.events.values()]
  }
  async addRemote(list: AppEvent[]) {
    for (const e of list) this.events.set(e.id, { ...e, synced: 1 })
  }
  async markSynced(ids: string[]) {
    for (const id of ids) this.events.get(id)!.synced = 1
  }
  async getVersions() {
    return { ...this.versions }
  }
  async setVersions(v: Record<string, string>) {
    this.versions = v
  }
}

describe('mergeEvents', () => {
  it('unions by id and keeps time order', () => {
    const a = ev('body.weight', '2026-12-01', { kg: 94 })
    const b = ev('body.weight', '2026-12-02', { kg: 93.8 })
    expect(mergeEvents([b], [a, b]).map((e) => e.id)).toEqual([a.id, b.id])
  })
})

describe('runSync', () => {
  it('brings two devices to the same log, across months', async () => {
    const remote = new MemoryRemote()
    const phone = new MemoryLocal()
    const laptop = new MemoryLocal()
    phone.add(ev('diet.meal', '2026-11-30', { name: 'Eggs', kcal: 300, protein: 24 }), ev('body.weight', '2026-12-01', { kg: 94 }))
    laptop.add(ev('training.set', '2026-12-01', { session: 'push', exercise: 'bench-press', name: 'Bench', weight: 70, reps: 8 }))

    await runSync(phone, remote)
    await runSync(laptop, remote)
    const r = await runSync(phone, remote)

    expect(r.pulled).toBe(1)
    expect([...phone.events.keys()].sort()).toEqual([...laptop.events.keys()].sort())
    expect(phone.events.size).toBe(3)
    expect([...remote.files.keys()].sort()).toEqual(['2026-11', '2026-12'])
    expect([...phone.events.values()].every((e) => e.synced === 1)).toBe(true)
  })

  it('does nothing when nothing changed', async () => {
    const remote = new MemoryRemote()
    const phone = new MemoryLocal()
    phone.add(ev('body.weight', '2026-12-01', { kg: 94 }))
    await runSync(phone, remote)
    const again = await runSync(phone, remote)
    expect(again).toEqual({ pulled: 0, pushed: 0, buckets: 0 })
  })

  it('retries when another device writes first, losing nothing', async () => {
    const remote = new MemoryRemote()
    const phone = new MemoryLocal()
    const laptop = new MemoryLocal()
    laptop.add(ev('body.weight', '2026-12-03', { kg: 93.5 }))
    await runSync(laptop, remote)

    phone.add(ev('body.weight', '2026-12-04', { kg: 93.4 }))
    const sneaky = ev('diet.meal', '2026-12-04', { name: 'Shake', kcal: 200, protein: 40 })
    remote.interfereOnce = (bucket) => {
      const f = remote.files.get(bucket)!
      remote.files.set(bucket, { events: mergeEvents(f.events, [sneaky]), version: 'other' })
    }
    await runSync(phone, remote)

    const ids = remote.files.get('2026-12')!.events.map((e) => e.id)
    expect(ids).toHaveLength(3)
    expect(phone.events.has(sneaky.id)).toBe(true)
  })
})

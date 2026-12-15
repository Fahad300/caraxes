import type { AppEvent } from '../events'

/**
 * Union of two event lists by id. Events are immutable, so two copies with the
 * same id are the same event and either can be kept. Sorted by id (time order).
 */
export function mergeEvents(a: readonly AppEvent[], b: readonly AppEvent[]): AppEvent[] {
  const byId = new Map<string, AppEvent>()
  for (const e of a) byId.set(e.id, e)
  for (const e of b) if (!byId.has(e.id)) byId.set(e.id, e)
  return [...byId.values()].sort((x, y) => (x.id < y.id ? -1 : x.id > y.id ? 1 : 0))
}

/** Strips device-only fields before an event leaves the device. */
export function toWire(e: AppEvent & { synced?: unknown }): AppEvent {
  const { id, type, ts, day, device, payload } = e
  return { id, type, ts, day, device, payload } as AppEvent
}

/** One event per line, so the data repo's history reads as a diary. */
export function serializeBucket(bucket: string, events: readonly AppEvent[]): string {
  const lines = events.map((e) => '    ' + JSON.stringify(toWire(e)))
  return `{\n  "format": "caraxes-events/1",\n  "bucket": ${JSON.stringify(bucket)},\n  "events": [\n${lines.join(',\n')}\n  ]\n}\n`
}

export function parseBucket(text: string): AppEvent[] {
  const data = JSON.parse(text) as { format?: string; events?: AppEvent[] }
  if (!Array.isArray(data.events)) throw new Error('Not a Caraxes events file')
  return data.events
}

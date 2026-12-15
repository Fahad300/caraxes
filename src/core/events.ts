/**
 * The activity log is the single source of truth for Caraxes.
 *
 * Every user action is stored as an immutable event. Screens, totals, streaks
 * and dragon XP are all derived from the log, never stored on their own.
 *
 * Modules add their own event types by augmenting EventMap:
 *
 *   declare module '../../core/events' {
 *     interface EventMap { 'diet.meal': MealPayload }
 *   }
 */

// eslint-disable-next-line @typescript-eslint/no-empty-object-type
export interface EventMap {
  /** Tombstone: hides another event. Events are never edited or hard-deleted. */
  'core.deleted': { target: string }
  /** A synced setting. The newest value for a key wins. */
  'core.setting': { key: string; value: unknown }
}

export type EventType = keyof EventMap & string

export type AppEvent<K extends EventType = EventType> = {
  [P in K]: {
    /** Time-sortable unique id. */
    id: string
    type: P
    /** ISO timestamp of when the event was recorded. */
    ts: string
    /** Local calendar day the event belongs to, YYYY-MM-DD. */
    day: string
    /** Which device recorded it. */
    device: string
    payload: EventMap[P]
  }
}[K]

/** An event as stored on this device, with its sync flag. */
export type StoredEvent = AppEvent & { synced: 0 | 1 }


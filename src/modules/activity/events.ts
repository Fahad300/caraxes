declare module '../../core/events' {
  interface EventMap {
    /** A sport or activity with its start time and length. */
    'activity.session': { kind: string; startedAt: string; durationMin: number; note?: string }
  }
}

export {}

declare module '../../core/events' {
  interface EventMap {
    /** Start my day: the morning check-in. */
    'day.checkin': { sleepHours?: number; energy?: number; note?: string }
  }
}

export {}

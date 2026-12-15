export interface SetPayload {
  /** Day key of the programme session, e.g. 'push'. */
  session: string
  exercise: string
  /** Name at the time, so swaps keep their history readable. */
  name: string
  weight: number
  reps: number
}

declare module '../../core/events' {
  interface EventMap {
    'training.set': SetPayload
    /** A session marked done for its day. */
    'training.finished': { session: string; durationMin?: number }
  }
}

export {}

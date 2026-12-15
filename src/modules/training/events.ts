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
    /** Start gym: begins the session clock. */
    'training.started': { session: string }
    /** A user-added exercise on a plan day. Removed with core.deleted. */
    'training.exerciseAdded': CustomExercisePayload
  }
}

export interface CustomExercisePayload {
  session: string
  /** Unique id for the exercise, used by its sets. */
  exercise: string
  name: string
  phase: 'Activation' | 'Compound' | 'Isolation' | 'Core'
  target: string
  sets: number
  reps: [number, number]
  perSide?: boolean
}

export {}

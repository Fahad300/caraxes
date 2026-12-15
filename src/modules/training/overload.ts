import type { AppEvent } from '../../core/events'
import type { ProgramExercise } from './program'

export interface Advice {
  weight?: number
  reps?: number
  text: string
}

/** Weight step for the next jump: 2.5 kg, or 1 kg for very light isolation work. */
export function weightStep(weight: number): number {
  return weight < 15 ? 1 : 2.5
}

/**
 * Progressive overload, as the plan states it: add reps inside the range
 * first; once every set reaches the top of the range, add weight and drop
 * back to the bottom of the range.
 */
export function nextTarget(ex: ProgramExercise, lastSession: AppEvent<'training.set'>[]): Advice {
  if (!ex.reps) return { text: '' }
  const [lo, hi] = ex.reps
  if (!lastSession.length) return { reps: lo, text: `Find a weight you can lift for ${lo}–${hi} clean reps.` }

  const top = Math.max(...lastSession.map((s) => s.payload.weight))
  const atTop = lastSession.filter((s) => s.payload.weight === top)
  const allTop = atTop.length >= ex.sets && atTop.every((s) => s.payload.reps >= hi)
  if (allTop) {
    const w = +(top + weightStep(top)).toFixed(1)
    return { weight: w, reps: lo, text: `All sets hit ${hi}. Go up to ${w} kg and aim for ${lo}.` }
  }
  const best = Math.max(...atTop.map((s) => s.payload.reps))
  const goal = Math.min(hi, best + 1)
  return { weight: top, reps: goal, text: `Stay at ${top} kg and aim for ${goal} reps.` }
}

/** Estimated one-rep max (Epley). Used to judge personal records across rep counts. */
export function e1rm(weight: number, reps: number): number {
  return reps <= 1 ? weight : weight * (1 + reps / 30)
}

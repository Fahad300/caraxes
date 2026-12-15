import { addDays } from '../../core/dates'
import type { LogView } from '../../core/useLog'
import { effectiveDay, PROGRAM } from './program'

export type Muscle =
  | 'chest'
  | 'front-delts'
  | 'side-delts'
  | 'rear-delts'
  | 'triceps'
  | 'biceps'
  | 'abs'
  | 'obliques'
  | 'lats'
  | 'upper-back'
  | 'lower-back'
  | 'glutes'
  | 'glute-med'
  | 'quads'
  | 'hamstrings'
  | 'adductors'
  | 'calves'

export const MUSCLE_NAMES: Record<Muscle, string> = {
  chest: 'Chest',
  'front-delts': 'Front delts',
  'side-delts': 'Side delts',
  'rear-delts': 'Rear delts',
  triceps: 'Triceps',
  biceps: 'Biceps',
  abs: 'Abs',
  obliques: 'Core',
  lats: 'Lats',
  'upper-back': 'Upper back',
  'lower-back': 'Lower back',
  glutes: 'Glutes',
  'glute-med': 'Glute medius',
  quads: 'Quads',
  hamstrings: 'Hamstrings',
  adductors: 'Adductors',
  calves: 'Calves',
}

const RULES: [RegExp, Muscle[]][] = [
  [/upper chest|chest/i, ['chest']],
  [/front and side delts|side and front/i, ['front-delts', 'side-delts']],
  [/front delt/i, ['front-delts']],
  [/side delt/i, ['side-delts']],
  [/rear delt/i, ['rear-delts']],
  [/rotator cuff/i, ['rear-delts']],
  [/tricep/i, ['triceps']],
  [/bicep/i, ['biceps']],
  [/\babs\b/i, ['abs']],
  [/core|anti-rotation/i, ['obliques', 'abs']],
  [/\blats\b/i, ['lats']],
  [/mid-back|upper back/i, ['upper-back']],
  [/^back$/i, ['lats', 'upper-back']],
  [/glute medius/i, ['glute-med']],
  [/glutes/i, ['glutes']],
  [/quads/i, ['quads']],
  [/hamstring/i, ['hamstrings']],
  [/adductor/i, ['adductors']],
  [/calves|calf/i, ['calves']],
  [/shoulders/i, ['front-delts', 'side-delts']],
]

/** Muscles named in an exercise's target text, e.g. "Hamstrings, glutes". */
export function musclesFor(target: string): Muscle[] {
  const out = new Set<Muscle>()
  for (const part of target.split(',').map((p) => p.trim())) for (const [re, ms] of RULES) if (re.test(part)) ms.forEach((m) => out.add(m))
  return [...out]
}

/** Working sets per muscle in the 7 days ending `today`. */
export function weeklyMuscleSets(log: LogView, today: string): Map<Muscle, number> {
  const since = addDays(today, -6)
  const targetOf = new Map<string, string>()
  for (const d of PROGRAM) for (const e of effectiveDay(d, log).exercises) targetOf.set(e.id, e.target)
  const out = new Map<Muscle, number>()
  for (const s of log.of('training.set')) {
    if (s.day < since || s.day > today) continue
    const target = targetOf.get(s.payload.exercise)
    if (!target) continue
    for (const m of musclesFor(target)) out.set(m, (out.get(m) ?? 0) + 1)
  }
  return out
}

import type { LogView } from '../../core/useLog'

/**
 * The starting programme, from the December 2026 training plan.
 *
 * Machine names are placeholders: what stays fixed is the target muscle, the
 * phase order and the set/rep scheme. Swaps are recorded as settings, so the
 * programme itself never needs editing for a different gym.
 */

export type Phase = 'Warm-up' | 'Activation' | 'Compound' | 'Isolation' | 'Core' | 'Post-stretch'

export interface ProgramExercise {
  id: string
  name: string
  phase: Phase
  target: string
  /** Working sets; 0 for warm-up and stretch blocks that aren't logged per set. */
  sets: number
  /** Rep range, e.g. [6, 10]. Undefined for warm-up and stretches. */
  reps?: [number, number]
  perSide?: boolean
  rest?: string
  notes?: string
}

export interface ProgramDay {
  /** ISO weekday, 1 = Monday. */
  weekday: number
  key: string
  name: string
  focus: string
  exercises: ProgramExercise[]
}

const warmup = (id: string, drills: string, notes?: string): ProgramExercise => ({
  id,
  name: `Treadmill 5–7 min, then ${drills}`,
  phase: 'Warm-up',
  target: 'Whole body',
  sets: 0,
  notes: notes ?? 'Warm, not tired',
})
const stretch = (id: string, list: string): ProgramExercise => ({ id, name: list, phase: 'Post-stretch', target: 'Mobility', sets: 0 })

export const PROGRAM: ProgramDay[] = [
  {
    weekday: 1,
    key: 'push',
    name: 'Upper Push',
    focus: 'Chest, front and side delts, triceps',
    exercises: [
      warmup('push-warmup', 'arm circles, cross-body arm swings, scapular push-ups, walkouts to push-up'),
      { id: 'cable-er-pec-fly', name: 'Cable external rotation + light pec fly', phase: 'Activation', target: 'Rotator cuff, chest', sets: 3, reps: [15, 20], notes: 'Prehab, stay light' },
      { id: 'bench-press', name: 'Bench press', phase: 'Compound', target: 'Chest', sets: 4, reps: [6, 10], rest: '2–3 min', notes: 'Main lift' },
      { id: 'incline-db-press', name: 'Incline DB press', phase: 'Compound', target: 'Upper chest', sets: 3, reps: [6, 10], rest: '2 min' },
      { id: 'standing-shoulder-press', name: 'Standing shoulder press (straight bar)', phase: 'Compound', target: 'Front delts', sets: 3, reps: [8, 10] },
      { id: 'pec-fly', name: 'Pec fly', phase: 'Isolation', target: 'Chest', sets: 3, reps: [12, 15] },
      { id: 'lateral-front-raise', name: 'Lateral + front raise combo', phase: 'Isolation', target: 'Side and front delts', sets: 3, reps: [12, 15] },
      { id: 'rope-pushdown', name: 'Rope pushdown', phase: 'Isolation', target: 'Triceps', sets: 3, reps: [12, 15] },
      stretch('push-stretch', "Doorway chest stretch, cross-body shoulder, overhead triceps, child's pose"),
    ],
  },
  {
    weekday: 2,
    key: 'lower-a',
    name: 'Lower A',
    focus: 'Quad-dominant',
    exercises: [
      warmup('lower-a-warmup', 'leg swings, walking lunges, bodyweight squats, knee-to-chest pulls', 'No jumping, no high knees'),
      { id: 'leg-ext-activation', name: 'Leg extension or bodyweight squats', phase: 'Activation', target: 'Quads', sets: 2, reps: [15, 20], notes: 'Light' },
      { id: 'leg-press', name: 'Leg press', phase: 'Compound', target: 'Quads, glutes', sets: 4, reps: [6, 10], rest: '2–3 min', notes: 'Main lift' },
      { id: 'hack-squat', name: 'Hack or Smith squat', phase: 'Compound', target: 'Quads', sets: 3, reps: [8, 10] },
      { id: 'leg-extension', name: 'Leg extension', phase: 'Isolation', target: 'Quads', sets: 3, reps: [12, 15] },
      { id: 'seated-leg-curl-light', name: 'Seated leg curl', phase: 'Isolation', target: 'Hamstrings', sets: 3, reps: [10, 12], notes: 'Second hamstring day' },
      { id: 'hip-abduction', name: 'DB side-lying hip abduction', phase: 'Isolation', target: 'Glute medius', sets: 3, reps: [15, 20], perSide: true },
      { id: 'calf-raise-a', name: 'Calf raise', phase: 'Isolation', target: 'Calves', sets: 3, reps: [12, 20] },
      stretch('lower-a-stretch', 'Standing quad stretch, standing calf stretch, figure-4 glute stretch, child\'s pose'),
    ],
  },
  {
    weekday: 3,
    key: 'pull',
    name: 'Upper Pull',
    focus: 'Back, rear delts, biceps, core',
    exercises: [
      warmup('pull-warmup', 'backward arm circles, cat-cow, torso rotations, light dead hangs'),
      { id: 'scap-activation', name: 'Scapular retractions, wall slides', phase: 'Activation', target: 'Upper back', sets: 2, reps: [12, 15] },
      { id: 'lat-pulldown', name: 'Lat pulldown', phase: 'Compound', target: 'Lats', sets: 4, reps: [6, 10], rest: '2–3 min', notes: 'Main lift' },
      { id: 'seated-row', name: 'Seated row', phase: 'Compound', target: 'Mid-back', sets: 3, reps: [8, 10] },
      { id: 'db-reverse-fly', name: 'DB reverse fly', phase: 'Isolation', target: 'Rear delts', sets: 3, reps: [10, 12], notes: 'Alternate chest-supported and bent-over each session' },
      { id: 'face-pull', name: 'Face pull', phase: 'Isolation', target: 'Rear delts, upper back', sets: 3, reps: [12, 15] },
      { id: 'db-incline-curl', name: 'DB incline curl', phase: 'Isolation', target: 'Biceps', sets: 3, reps: [10, 12] },
      { id: 'cable-crunch', name: 'Cable or machine crunch', phase: 'Core', target: 'Abs', sets: 3, reps: [12, 15] },
      stretch('pull-stretch', "Overhead lat stretch, cross-body rear delt, biceps wall stretch, child's pose with side reach"),
    ],
  },
  {
    weekday: 4,
    key: 'lower-b',
    name: 'Lower B',
    focus: 'Hinge and glutes',
    exercises: [
      warmup('lower-b-warmup', 'glute bridges, bodyweight good mornings, leg swings, lunge with reach'),
      { id: 'glute-bridge-activation', name: 'Glute bridge or pull-through', phase: 'Activation', target: 'Glutes', sets: 2, reps: [15, 15] },
      { id: 'rdl', name: 'Machine or Smith RDL, or hip thrust', phase: 'Compound', target: 'Hamstrings, glutes', sets: 4, reps: [6, 10], rest: '2–3 min', notes: 'Main lift' },
      { id: 'seated-leg-curl-heavy', name: 'Seated leg curl', phase: 'Compound', target: 'Hamstrings', sets: 3, reps: [8, 10], notes: "Heavier than Tuesday's" },
      { id: 'quadruped-kickback', name: 'Bodyweight quadruped kickback', phase: 'Isolation', target: 'Glutes', sets: 3, reps: [15, 20], perSide: true },
      { id: 'db-sumo-squat', name: 'DB sumo squat', phase: 'Isolation', target: 'Adductors, glutes', sets: 3, reps: [12, 15] },
      { id: 'calf-raise-b', name: 'Calf raise', phase: 'Isolation', target: 'Calves', sets: 3, reps: [12, 20], notes: 'Second calf day' },
      { id: 'pallof-press', name: 'Cable Pallof press', phase: 'Core', target: 'Core, anti-rotation', sets: 3, reps: [12, 15], perSide: true },
      stretch('lower-b-stretch', 'Standing hamstring stretch, figure-4 glute stretch, hip flexor lunge stretch, standing calf stretch'),
    ],
  },
  {
    weekday: 5,
    key: 'full',
    name: 'Full Body',
    focus: 'Second exposure, moderate load',
    exercises: [
      warmup('full-warmup', 'arm circles, cross-body arm swings, bodyweight squats, torso rotations'),
      { id: 'incline-or-machine-press', name: 'Incline DB press or machine chest press', phase: 'Compound', target: 'Chest', sets: 3, reps: [10, 12], notes: 'Moderate, 2 reps in reserve' },
      { id: 'row-or-pulldown', name: 'Seated row or lat pulldown', phase: 'Compound', target: 'Back', sets: 3, reps: [10, 12], notes: 'Moderate' },
      { id: 'lateral-raise', name: 'Machine or DB lateral raise', phase: 'Isolation', target: 'Side delts', sets: 3, reps: [12, 15] },
      { id: 'face-pull-or-reverse-fly', name: 'Face pull or DB reverse fly', phase: 'Isolation', target: 'Rear delts', sets: 3, reps: [12, 15], notes: 'Second rear delt day' },
      { id: 'ez-bar-curl', name: 'EZ bar curl', phase: 'Isolation', target: 'Biceps', sets: 3, reps: [10, 12] },
      { id: 'overhead-triceps', name: 'Cable overhead triceps extension', phase: 'Isolation', target: 'Triceps', sets: 3, reps: [10, 12] },
      { id: 'hanging-leg-raise', name: 'Hanging leg raise', phase: 'Core', target: 'Abs', sets: 3, reps: [12, 15], notes: 'Cut first if short on time' },
      stretch('full-stretch', 'Chest doorway stretch, overhead lat stretch, overhead triceps stretch, standing quad stretch'),
    ],
  },
]

export const RULES = [
  'Lift first, play after.',
  'No jumping or plyometrics above 90 kg bodyweight.',
  'Compounds always before isolation.',
  'Add reps inside the range first, then add weight and drop to the bottom of the range.',
  'Review the block at 8 to 12 weeks. No mid-cycle swaps of the plan itself.',
]

export function programDay(weekday: number): ProgramDay | undefined {
  return PROGRAM.find((d) => d.weekday === weekday)
}

export function programDayByKey(key: string): ProgramDay | undefined {
  return PROGRAM.find((d) => d.key === key)
}

export function exerciseById(id: string): ProgramExercise | undefined {
  for (const d of PROGRAM) for (const e of d.exercises) if (e.id === id) return e
  return undefined
}


/**
 * The plan for one day as used on screen: the base programme plus any
 * exercises added in the app, placed with their phase so compounds stay
 * before isolation.
 */
export function effectiveDay(day: ProgramDay, log: LogView): ProgramDay {
  const added = log.of('training.exerciseAdded').filter((e) => e.payload.session === day.key)
  if (!added.length) return day
  const order: Phase[] = ['Warm-up', 'Activation', 'Compound', 'Isolation', 'Core', 'Post-stretch']
  const custom: (ProgramExercise & { eventId: string })[] = added.map((e) => ({
    id: e.payload.exercise,
    name: e.payload.name,
    phase: e.payload.phase,
    target: e.payload.target,
    sets: e.payload.sets,
    reps: e.payload.reps,
    perSide: e.payload.perSide,
    notes: 'Added by you',
    eventId: e.id,
  }))
  const all = [...day.exercises, ...custom]
  const rank = (e: ProgramExercise) => order.indexOf(e.phase)
  // Stable sort by phase keeps the plan's own order inside each phase.
  const exercises = all.map((e, i) => ({ e, i })).sort((a, b) => rank(a.e) - rank(b.e) || a.i - b.i).map((x) => x.e)
  return { ...day, exercises }
}

export function customEventId(ex: ProgramExercise): string | undefined {
  return (ex as ProgramExercise & { eventId?: string }).eventId
}

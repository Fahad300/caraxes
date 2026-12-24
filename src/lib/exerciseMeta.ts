// Pictures, muscles and instructions for an exercise. Catalog exercises carry
// their own. The starting routine uses gym-floor names ("Bench press") that
// don't match a catalog entry, so those are mapped to the closest movement
// here, at read time; nothing stored changes.
import { clipUrl } from './exerciseClips';
import { CATALOG_EXERCISES } from './local/catalog';
import type { Row } from './local/store';

// Tied to one version, so nobody can change or remove a picture under the app.
export const EXERCISE_IMAGE_BASE =
  'https://raw.githubusercontent.com/yuhonas/free-exercise-db/a304abf2afcf2d2e89db658431f2a1ae52b5ebf1/exercises/';

const ALIASES: Record<string, string> = {
  'pec fly (light)': 'Butterfly',
  'pec fly (isolation)': 'Butterfly',
  'bench press': 'Barbell_Bench_Press_-_Medium_Grip',
  'incline db press': 'Incline_Dumbbell_Press',
  'incline db press or machine chest press (moderate)': 'Incline_Dumbbell_Press',
  'standing shoulder press (straight bar)': 'Standing_Military_Press',
  'lateral + front raise combo': 'Side_Lateral_Raise',
  'machine/db lateral raise': 'Side_Lateral_Raise',
  'rope pushdown': 'Triceps_Pushdown_-_Rope_Attachment',
  'leg extension / bw squat': 'Leg_Extensions',
  'leg extension (isolation)': 'Leg_Extensions',
  'hack/smith squat': 'Hack_Squat',
  'calf raise': 'Standing_Calf_Raises',
  'scap retraction / wall slides': 'Scapular_Pull-Up',
  'lat pulldown': 'Wide-Grip_Lat_Pulldown',
  'seated row': 'Seated_Cable_Rows',
  'seated row or lat pulldown (moderate)': 'Seated_Cable_Rows',
  'db reverse fly': 'Reverse_Flyes',
  'db incline curl': 'Incline_Dumbbell_Curl',
  'cable/machine crunch': 'Cable_Crunch',
  'glute bridge / pull-through': 'Barbell_Glute_Bridge',
  'machine/smith rdl or hip thrust': 'Romanian_Deadlift',
  'bodyweight quadruped kickback': 'Glute_Kickback',
  'db sumo squat': 'Plie_Dumbbell_Squat',
  'cable pallof press': 'Pallof_Press',
  'light arm circles': 'Arm_Circles',
  'ez bar curl': 'EZ-Bar_Curl',
  'cable overhead tricep extension': 'Cable_Rope_Overhead_Triceps_Extension',
};

// Movements the catalog has no picture for still count towards a muscle.
const MUSCLES_ONLY: Record<string, string[]> = {
  'db side-lying hip abduction': ['abductors'],
};

const byId = new Map(CATALOG_EXERCISES.map((e) => [e.id as string, e]));
const byName = new Map(CATALOG_EXERCISES.map((e) => [String(e.name).toLowerCase(), e]));

export interface ExerciseMeta {
  images: string[]; // full URLs: start and end position
  clip: string | null; // full URL of a short video, where there is one
  primaryMuscles: string[];
  secondaryMuscles: string[];
  equipment: string | null;
  instructions: string[];
}

const NONE: ExerciseMeta = {
  images: [],
  clip: null,
  primaryMuscles: [],
  secondaryMuscles: [],
  equipment: null,
  instructions: [],
};

function toMeta(row: Row): ExerciseMeta {
  return {
    images: (row.images ?? []).map((path: string) => `${EXERCISE_IMAGE_BASE}${path}`),
    clip: clipUrl(row.external_id),
    primaryMuscles: row.primary_muscles ?? [],
    secondaryMuscles: row.secondary_muscles ?? [],
    equipment: row.equipment ?? null,
    instructions: row.instructions ?? [],
  };
}

export function exerciseMeta(id: string | null | undefined, name: string): ExerciseMeta {
  const direct = id ? byId.get(id) : undefined;
  if (direct) return toMeta(direct);
  const key = name.trim().toLowerCase();
  const alias = ALIASES[key];
  const aliased = alias ? byId.get(`catalog:${alias}`) : byName.get(key);
  if (aliased) return toMeta(aliased);
  return MUSCLES_ONLY[key] ? { ...NONE, primaryMuscles: MUSCLES_ONLY[key] } : NONE;
}

// The nine groups you think in at the gym, from the catalog's anatomy names.
export const MUSCLE_BUCKETS = [
  'Chest',
  'Back',
  'Shoulders',
  'Arms',
  'Core',
  'Quads',
  'Hamstrings',
  'Glutes',
  'Calves',
] as const;
export type MuscleBucket = (typeof MUSCLE_BUCKETS)[number];

const BUCKET_OF: Record<string, MuscleBucket> = {
  chest: 'Chest',
  lats: 'Back',
  'middle back': 'Back',
  'lower back': 'Back',
  traps: 'Back',
  shoulders: 'Shoulders',
  biceps: 'Arms',
  triceps: 'Arms',
  forearms: 'Arms',
  abdominals: 'Core',
  quadriceps: 'Quads',
  adductors: 'Quads',
  hamstrings: 'Hamstrings',
  glutes: 'Glutes',
  abductors: 'Glutes',
  calves: 'Calves',
};

export const bucketOf = (muscle: string | undefined): MuscleBucket | null =>
  (muscle && BUCKET_OF[muscle]) || null;

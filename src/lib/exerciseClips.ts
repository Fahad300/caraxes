// Short silent loops for exercises that have one. Clips are from
// https://github.com/namnq/workout-free-videos (CC0, so free to use anywhere).
// They are AI-made, so an exercise is only listed here after its clip was
// checked against the catalog's own steps: same movement, same equipment.
// Some others have a YouTube video (youtube.ts), the rest their two pictures. Tested in scripts/clips.test.mjs.

// Fixed to one version, so a clip never changes or moves under the app.
const BASE = 'https://cdn.jsdelivr.net/gh/namnq/workout-free-videos@v2.2.0/media/video/';

// Catalog id (without "catalog:") -> clip file name.
export const CLIPS: Record<string, string> = {
  // Chest
  'Barbell_Bench_Press_-_Medium_Grip': 'barbell-bench-press',
  'Barbell_Incline_Bench_Press_-_Medium_Grip': 'incline-bench-press',
  Butterfly: 'pec-dec',
  Cable_Crossover: 'cable-crossovers-bent-over',
  'Dips_-_Chest_Version': 'chest-dip',
  Dumbbell_Bench_Press: 'dumbbell-bench-press',
  Dumbbell_Flyes: 'dumbbell-flys',
  Incline_Dumbbell_Press: 'incline-dumbbell-bench-press',
  Pushups: 'push-up',

  // Shoulders
  Arnold_Dumbbell_Press: 'seated-arnold-press',
  Dumbbell_Shoulder_Press: 'seated-dumbbell-press',
  Face_Pull: 'cable-face-pull',
  'Front_Two-Dumbbell_Raise': 'dumbbell-front-raise',
  Reverse_Flyes: 'dumbbell-reverse-fly-on-incline-bench',
  Reverse_Machine_Flyes: 'machine-reverse-fly',
  Seated_Dumbbell_Press: 'seated-dumbbell-press',
  Side_Lateral_Raise: 'dumbbell-lateral-raise',
  Standing_Military_Press: 'military-press',

  // Arms
  Barbell_Curl: 'standing-barbell-curl',
  Bench_Dips: 'tricep-bench-dip',
  Cable_One_Arm_Tricep_Extension: 'one-arm-cable-extension',
  'Close-Grip_Barbell_Bench_Press': 'close-grip-bench-press',
  Concentration_Curls: 'concentration-curl',
  Dumbbell_Alternate_Bicep_Curl: 'alternating-standing-dumbbell-curl',
  Hammer_Curls: 'standing-hammer-curl',
  Incline_Dumbbell_Curl: 'incline-dumbbell-curl',
  Preacher_Curl: 'ez-bar-preacher-curl',
  'Seated_Dumbbell_Palms-Up_Wrist_Curl': 'dumbbell-wrist-curl',
  'Seated_Palm-Up_Barbell_Wrist_Curl': 'seated-barbell-wrist-curl',
  'Seated_Palms-Down_Barbell_Wrist_Curl': 'reverse-barbell-wrist-curl',
  Standing_Biceps_Cable_Curl: 'cable-curl',
  Tricep_Dumbbell_Kickback: 'tricep-kickback',
  'Triceps_Pushdown_-_V-Bar_Attachment': 'cable-tricep-extension-with-v-bar',

  // Back
  Barbell_Deadlift: 'deadlifts',
  Barbell_Shrug: 'barbell-shrug',
  Barbell_Shrug_Behind_The_Back: 'behind-the-back-barbell-shrug',
  Bent_Over_Barbell_Row: 'bent-over-row',
  'Bent_Over_Two-Dumbbell_Row': 'bent-over-dumbbell-row',
  'Chin-Up': 'chin-up',
  Dumbbell_Incline_Row: 'chest-supported-dumbbell-row',
  Dumbbell_Shrug: 'dumbbell-shrug',
  Hyperextensions_Back_Extensions: 'hyperextension',
  Inverted_Row: 'high-inverted-row',
  'Lying_T-Bar_Row': 'machine-t-bar-row',
  Pullups: 'wide-grip-pull-up',
  Seated_Cable_Rows: 'seated-cable-row',
  'Straight-Arm_Pulldown': 'straight-arm-lat-pull-down',
  Superman: 'superman',
  Underhand_Cable_Pulldowns: 'reverse-grip-lat-pull-down',
  Upright_Barbell_Row: 'barbell-upright-row',
  'V-Bar_Pulldown': 'v-bar-pull-down',
  'Wide-Grip_Lat_Pulldown': 'lat-pull-down',

  // Core
  'Barbell_Ab_Rollout_-_On_Knees': 'abdominal-barbell-rollouts',
  Cable_Crunch: 'cable-crunch',
  Dead_Bug: 'dead-bug',
  Dumbbell_Side_Bend: 'dumbbell-side-bends',
  'Sit-Up': 'sit-up',

  // Legs and glutes
  Ball_Leg_Curl: 'exercise-ball-leg-curl',
  Barbell_Hip_Thrust: 'barbell-hip-thrust',
  Barbell_Squat: 'barbell-back-squat',
  Cable_Hip_Adduction: 'cable-hip-adduction',
  Calf_Press_On_The_Leg_Press_Machine: '45-degree-leg-press-calf-raise',
  Freehand_Jump_Squat: 'bodyweight-jump-squat',
  Front_Barbell_Squat: 'front-squat',
  Glute_Ham_Raise: 'glute-ham-raise',
  Glute_Kickback: 'glute-kick-back',
  Hack_Squat: 'machine-hack-squat',
  Leg_Extensions: 'leg-extension',
  Leg_Press: 'leg-press',
  Lying_Leg_Curls: 'leg-curl',
  Seated_Calf_Raise: 'seated-calf-raise',
  Seated_Leg_Curl: 'seated-leg-curl',
  Split_Squat_with_Dumbbells: 'bulgarian-split-squat',
  Standing_Calf_Raises: 'standing-machine-calf-raise',
  'Stiff-Legged_Barbell_Deadlift': 'stiff-leg-deadlift',
  'Stiff-Legged_Dumbbell_Deadlift': 'dumbbell-stiff-leg-deadlift',
  Thigh_Abductor: 'hip-abduction-machine',
  Thigh_Adductor: 'hip-adduction-machine',

  // Cardio
  Rowing_Stationary: 'concept-2-rowing-machine',
};

export const fileUrl = (file: string) => `${BASE}${file}.mp4`;

export function clipUrl(catalogId: string | null | undefined): string | null {
  const file = catalogId ? CLIPS[catalogId] : undefined;
  return file ? fileUrl(file) : null;
}

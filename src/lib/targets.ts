// Calorie, protein and water targets suggested from a person's stats.
// Pure functions with no imports, so they can be tested in plain Node
// (scripts/targets.test.mjs). Rules and constants come from docs/PROFILE.md;
// change them there first.
//
// These only *suggest* numbers. The stored profile targets are the source of
// truth and the user can overwrite any of them.

export type Sex = 'male' | 'female';
export type GoalType = 'fat_loss' | 'recomp' | 'bulk' | 'maintain';
export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'very_active';

export interface TargetInputs {
  sex: Sex;
  dateOfBirth: string; // YYYY-MM-DD
  heightCm: number;
  weightKg: number; // current weight
  goalType: GoalType;
  targetWeightKg: number | null;
  targetDate: string | null; // YYYY-MM-DD
  activityLevel: ActivityLevel;
  today: string; // YYYY-MM-DD, passed in so results are deterministic
}

export type CalorieNote = 'deficit_capped' | 'surplus_capped' | 'floor' | null;

export interface Targets {
  ageYears: number;
  bmr: number;
  tdee: number;
  // kg per week actually used after direction fixes and safety clamps.
  weeklyPaceKg: number;
  // kg per week the goal asked for, before clamping (what the UI warns about).
  requestedPaceKg: number;
  paceClamped: boolean;
  // True when the target weight/date was missing or pointed the wrong way for
  // the goal, so a default pace was used instead.
  usedDefaultPace: boolean;
  calorieAdjustment: number; // kcal/day relative to TDEE, after caps
  calories: number;
  calorieNote: CalorieNote;
  proteinLowG: number;
  proteinHighG: number;
  waterMl: number;
}

export const ACTIVITY_MULTIPLIER: Record<ActivityLevel, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  very_active: 1.725,
};

const KCAL_PER_KG = 7700;
const DEFAULT_PACE_KG_PER_WEEK: Record<GoalType, number> = {
  fat_loss: -0.5,
  bulk: 0.25,
  recomp: 0,
  maintain: 0,
};
// Per-week limits as a fraction of current body weight.
const MAX_LOSS_FRACTION = 0.01;
const MAX_GAIN_FRACTION = 0.005;
// Daily calorie adjustment limits as a fraction of TDEE.
const MAX_DEFICIT_FRACTION = 0.25;
const MAX_SURPLUS_FRACTION = 0.15;
const CALORIE_FLOOR: Record<Sex, number> = { male: 1500, female: 1200 };
// Protein g per kg of current body weight, [low, high].
const PROTEIN_PER_KG: Record<GoalType, [number, number]> = {
  fat_loss: [1.8, 2.3],
  recomp: [1.8, 2.3],
  bulk: [1.6, 2.2],
  maintain: [1.6, 2.2],
};
const WATER_ML_PER_KG = 35;

const roundTo = (value: number, step: number) => Math.round(value / step) * step;

// Whole days between two YYYY-MM-DD dates, immune to time zones and DST.
function daysBetween(from: string, to: string): number {
  const [fy, fm, fd] = from.split('-').map(Number);
  const [ty, tm, td] = to.split('-').map(Number);
  return Math.round((Date.UTC(ty, tm - 1, td) - Date.UTC(fy, fm - 1, fd)) / 86_400_000);
}

export function ageOn(dateOfBirth: string, today: string): number {
  const [by, bm, bd] = dateOfBirth.split('-').map(Number);
  const [ty, tm, td] = today.split('-').map(Number);
  let age = ty - by;
  if (tm < bm || (tm === bm && td < bd)) age -= 1;
  return age;
}

// Mifflin-St Jeor.
export function bmrFor(sex: Sex, weightKg: number, heightCm: number, ageYears: number): number {
  return 10 * weightKg + 6.25 * heightCm - 5 * ageYears + (sex === 'male' ? 5 : -161);
}

export function calculateTargets(input: TargetInputs): Targets {
  const ageYears = ageOn(input.dateOfBirth, input.today);
  const bmr = bmrFor(input.sex, input.weightKg, input.heightCm, ageYears);
  const tdee = bmr * ACTIVITY_MULTIPLIER[input.activityLevel];

  // --- weekly pace -------------------------------------------------------
  const goal = input.goalType;
  let requestedPaceKg = DEFAULT_PACE_KG_PER_WEEK[goal];
  let usedDefaultPace = goal === 'fat_loss' || goal === 'bulk';

  if ((goal === 'fat_loss' || goal === 'bulk') && input.targetWeightKg !== null && input.targetDate) {
    const days = daysBetween(input.today, input.targetDate);
    // Under a week left would produce an absurd pace; treat it as one week.
    const weeks = Math.max(days / 7, 1);
    const pace = (input.targetWeightKg - input.weightKg) / weeks;
    const rightDirection = goal === 'fat_loss' ? pace < 0 : pace > 0;
    if (days > 0 && rightDirection) {
      requestedPaceKg = pace;
      usedDefaultPace = false;
    }
  }

  const maxLoss = -MAX_LOSS_FRACTION * input.weightKg;
  const maxGain = MAX_GAIN_FRACTION * input.weightKg;
  const weeklyPaceKg = Math.min(maxGain, Math.max(maxLoss, requestedPaceKg));
  const paceClamped = weeklyPaceKg !== requestedPaceKg;

  // --- calories ----------------------------------------------------------
  let adjustment = (weeklyPaceKg * KCAL_PER_KG) / 7;
  let calorieNote: CalorieNote = null;

  const maxDeficit = MAX_DEFICIT_FRACTION * tdee;
  const maxSurplus = MAX_SURPLUS_FRACTION * tdee;
  if (adjustment < -maxDeficit) {
    adjustment = -maxDeficit;
    calorieNote = 'deficit_capped';
  } else if (adjustment > maxSurplus) {
    adjustment = maxSurplus;
    calorieNote = 'surplus_capped';
  }

  let calories = tdee + adjustment;
  if (calories < CALORIE_FLOOR[input.sex]) {
    calories = CALORIE_FLOOR[input.sex];
    adjustment = calories - tdee;
    calorieNote = 'floor';
  }

  // --- protein and water -------------------------------------------------
  const [lowPerKg, highPerKg] = PROTEIN_PER_KG[goal];

  return {
    ageYears,
    bmr,
    tdee,
    weeklyPaceKg,
    requestedPaceKg,
    paceClamped,
    usedDefaultPace,
    calorieAdjustment: adjustment,
    calories: roundTo(calories, 10),
    calorieNote,
    proteinLowG: roundTo(input.weightKg * lowPerKg, 5),
    proteinHighG: roundTo(input.weightKg * highPerKg, 5),
    waterMl: roundTo(input.weightKg * WATER_ML_PER_KG, 250),
  };
}

import { CALORIE_FLOOR, type GoalType, type Sex, type Targets } from './targets';
import { toUnit, type Unit } from './units';

const pace = (kg: number, unit: Unit) => `${kg >= 0 ? '+' : '−'}${Math.abs(toUnit(kg, unit)).toFixed(2)} ${unit}`;

// Plain-language explanations of how a set of targets was reached, shown next
// to the numbers (onboarding step 4 and the profile screen).
export function targetNotes(t: Targets, goal: GoalType, unit: Unit = 'kg'): string[] {
  const out: string[] = [];
  if (t.paceClamped) {
    out.push(
      `Your goal asked for ${pace(t.requestedPaceKg, unit)} per week, which is faster than is safe. ` +
        `We've limited it to ${pace(t.weeklyPaceKg, unit)} per week.`
    );
  } else if (t.usedDefaultPace) {
    out.push(`No usable target date, so a steady pace of ${pace(t.weeklyPaceKg, unit)} per week is used.`);
  } else if (goal === 'fat_loss' || goal === 'bulk') {
    out.push(`Pace to reach your target: ${pace(t.weeklyPaceKg, unit)} per week.`);
  }
  if (t.calorieNote === 'deficit_capped') {
    out.push('The daily deficit is capped at 25% of maintenance.');
  } else if (t.calorieNote === 'surplus_capped') {
    out.push('The daily surplus is capped at 15% of maintenance.');
  } else if (t.calorieNote === 'floor') {
    out.push(`Raised to ${t.calories} kcal, the lowest we recommend.`);
  }
  return out;
}

// For a number you typed yourself. It is a warning, not a limit: a doctor may
// have asked you to eat less.
export function calorieWarning(calories: number | null, sex: Sex | null): string | null {
  if (calories === null || !sex || calories >= CALORIE_FLOOR[sex]) return null;
  return `Less than ${CALORIE_FLOOR[sex].toLocaleString('en-US')} kcal a day is too little for most ${sex === 'male' ? 'men' : 'women'}. Only go this low if a doctor told you to.`;
}

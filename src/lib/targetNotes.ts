import type { GoalType, Targets } from './targets';

const kg = (n: number) => `${n >= 0 ? '+' : '−'}${Math.abs(n).toFixed(2)} kg`;

// Plain-language explanations of how a set of targets was reached, shown next
// to the numbers (onboarding step 4 and the profile screen).
export function targetNotes(t: Targets, goal: GoalType): string[] {
  const out: string[] = [];
  if (t.paceClamped) {
    out.push(
      `Your goal asked for ${kg(t.requestedPaceKg)} per week, which is faster than is safe. ` +
        `We've limited it to ${kg(t.weeklyPaceKg)} per week.`
    );
  } else if (t.usedDefaultPace) {
    out.push(`No usable target date, so a steady pace of ${kg(t.weeklyPaceKg)} per week is used.`);
  } else if (goal === 'fat_loss' || goal === 'bulk') {
    out.push(`Pace to reach your target: ${kg(t.weeklyPaceKg)} per week.`);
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

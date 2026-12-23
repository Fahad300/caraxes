// Run with:  node --test scripts/
// Expected values were worked out by hand from docs/PROFILE.md, not copied
// from the code's output.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { ageOn, bmrFor, calculateTargets } from '../src/lib/targets.ts';

const TODAY = '2026-10-15';
const near = (actual, expected, tolerance, label) =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${label}: expected ~${expected}, got ${actual}`);

test('age counts the birthday on the day itself, not before', () => {
  assert.equal(ageOn('1995-04-12', '2026-04-12'), 31);
  assert.equal(ageOn('1995-04-12', '2026-04-11'), 30);
  assert.equal(ageOn('2000-12-01', TODAY), 25);
});

test('Mifflin-St Jeor: male 84.5 kg, 178 cm, 31 y = 1807.5; female offset is -161', () => {
  near(bmrFor('male', 84.5, 178, 31), 1807.5, 0.001, 'male bmr');
  near(bmrFor('female', 70, 165, 25), 1445.25, 0.001, 'female bmr');
});

test('A: fat loss with a target date uses the implied pace (229 days, -4.5 kg)', () => {
  const t = calculateTargets({
    sex: 'male', dateOfBirth: '1995-04-12', heightCm: 178, weightKg: 84.5,
    goalType: 'fat_loss', targetWeightKg: 80, targetDate: '2027-06-01',
    activityLevel: 'moderate', today: TODAY,
  });
  assert.equal(t.ageYears, 31);
  near(t.tdee, 2801.625, 0.001, 'tdee');
  near(t.weeklyPaceKg, -0.13755, 0.0001, 'pace');
  near(t.calorieAdjustment, -151.31, 0.05, 'adjustment');
  assert.equal(t.calories, 2650);
  assert.equal(t.paceClamped, false);
  assert.equal(t.usedDefaultPace, false);
  assert.equal(t.calorieNote, null);
  assert.equal(t.proteinLowG, 150);
  assert.equal(t.proteinHighG, 195);
  assert.equal(t.waterMl, 3000);
});

test('B: an aggressive 60-day goal is clamped to 1% body weight, then capped at a 25% deficit', () => {
  const t = calculateTargets({
    sex: 'female', dateOfBirth: '2000-12-01', heightCm: 165, weightKg: 70,
    goalType: 'fat_loss', targetWeightKg: 60, targetDate: '2026-12-14',
    activityLevel: 'sedentary', today: TODAY,
  });
  near(t.requestedPaceKg, -1.1667, 0.001, 'requested');
  near(t.weeklyPaceKg, -0.7, 0.0001, 'clamped pace');
  assert.equal(t.paceClamped, true);
  near(t.tdee, 1734.3, 0.001, 'tdee');
  near(t.calorieAdjustment, -433.575, 0.001, 'capped adjustment');
  assert.equal(t.calorieNote, 'deficit_capped');
  assert.equal(t.calories, 1300);
  assert.equal(t.proteinLowG, 125);
  assert.equal(t.proteinHighG, 160);
  assert.equal(t.waterMl, 2500);
});

test('C: bulk with no target date uses +0.25 kg/week and the bulk protein range', () => {
  const t = calculateTargets({
    sex: 'male', dateOfBirth: '1990-01-01', heightCm: 180, weightKg: 75,
    goalType: 'bulk', targetWeightKg: null, targetDate: null,
    activityLevel: 'very_active', today: TODAY,
  });
  assert.equal(t.ageYears, 36);
  near(t.tdee, 2932.5, 0.001, 'tdee');
  assert.equal(t.usedDefaultPace, true);
  near(t.calorieAdjustment, 275, 0.001, 'surplus');
  assert.equal(t.calories, 3210);
  assert.equal(t.proteinLowG, 120);
  assert.equal(t.proteinHighG, 165);
  assert.equal(t.waterMl, 2750);
});

test('D: the calorie floor wins over the deficit cap', () => {
  const t = calculateTargets({
    sex: 'female', dateOfBirth: '1986-03-01', heightCm: 150, weightKg: 45,
    goalType: 'fat_loss', targetWeightKg: null, targetDate: null,
    activityLevel: 'sedentary', today: TODAY,
  });
  assert.equal(t.ageYears, 40);
  near(t.tdee, 1231.8, 0.001, 'tdee');
  assert.equal(t.calories, 1200);
  assert.equal(t.calorieNote, 'floor');
});

test('E: maintain and recomp eat at maintenance and ignore any target weight', () => {
  const base = {
    sex: 'male', dateOfBirth: '1995-04-12', heightCm: 178, weightKg: 84.5,
    targetWeightKg: 70, targetDate: '2027-06-01', activityLevel: 'moderate', today: TODAY,
  };
  for (const goalType of ['maintain', 'recomp']) {
    const t = calculateTargets({ ...base, goalType });
    assert.equal(t.weeklyPaceKg, 0, goalType);
    assert.equal(t.calories, 2800, goalType);
    assert.equal(t.usedDefaultPace, false, goalType);
  }
  assert.equal(calculateTargets({ ...base, goalType: 'recomp' }).proteinHighG, 195);
});

test('F: a fat-loss goal whose target is above current weight falls back to the default pace', () => {
  const t = calculateTargets({
    sex: 'male', dateOfBirth: '1995-04-12', heightCm: 178, weightKg: 80,
    goalType: 'fat_loss', targetWeightKg: 85, targetDate: '2027-06-01',
    activityLevel: 'moderate', today: TODAY,
  });
  assert.equal(t.usedDefaultPace, true);
  assert.equal(t.weeklyPaceKg, -0.5);
});

test('G: under a week to the target date is treated as one week, then clamped', () => {
  const t = calculateTargets({
    sex: 'male', dateOfBirth: '1990-01-01', heightCm: 180, weightKg: 75,
    goalType: 'bulk', targetWeightKg: 77, targetDate: '2026-10-18',
    activityLevel: 'moderate', today: TODAY,
  });
  near(t.requestedPaceKg, 2, 0.0001, 'requested');
  near(t.weeklyPaceKg, 0.375, 0.0001, 'clamped to 0.5% of 75 kg');
  assert.equal(t.paceClamped, true);
});

test('H: a target date that is today or past is ignored (default pace)', () => {
  const t = calculateTargets({
    sex: 'male', dateOfBirth: '1990-01-01', heightCm: 180, weightKg: 75,
    goalType: 'fat_loss', targetWeightKg: 70, targetDate: TODAY,
    activityLevel: 'moderate', today: TODAY,
  });
  assert.equal(t.usedDefaultPace, true);
  assert.equal(t.weeklyPaceKg, -0.5);
});

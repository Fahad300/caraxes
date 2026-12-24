import type { MaterialCommunityIcons } from '@expo/vector-icons';

type IconName = keyof typeof MaterialCommunityIcons.glyphMap;

// First match wins, so "Hams and glutes" is not just another leg day.
const BY_NAME: [RegExp, IconName][] = [
  [/full|whole|total/, 'human-handsup'],
  [/ham|glute|hinge|posterior|lower b/, 'kettlebell'],
  [/leg|lower|quad|cal(f|ves)/, 'run'],
  [/pull|back|row/, 'rowing'],
  [/push|chest|shoulder|press|delt/, 'weight-lifter'],
  [/arm|bicep|tricep/, 'arm-flex'],
  [/core|abs/, 'yoga'],
  [/cardio/, 'heart-pulse'],
];

// A picture for a training day, from what it is called.
export function workoutIcon(title: string): IconName {
  const name = title.toLowerCase();
  return BY_NAME.find(([words]) => words.test(name))?.[1] ?? 'dumbbell';
}

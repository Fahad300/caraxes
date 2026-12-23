// Motion tokens and Reduce Motion handling for the brand screens (onboarding).
// The rules live in docs/DESIGN_SYSTEM.md ("Onboarding motion"): state-driven
// only, plus two one-shot moments. Keep durations and springs here so screens
// never hard-code them.
import { useMemo } from 'react';
import {
  Easing,
  ReduceMotion,
  useReducedMotion,
  type WithSpringConfig,
} from 'react-native-reanimated';

// Milliseconds.
export const duration = {
  fast: 150, // color changes, selection, press release
  base: 220, // reveal / collapse, progress fill
  slow: 320, // step transition
  entrance: 400, // the one-shot welcome entrance (ceiling)
  countUp: 600, // the one-shot Targets count-up (ceiling)
} as const;

export const easeOut = Easing.out(Easing.cubic);
export const easeInOut = Easing.inOut(Easing.cubic);

// Scale a pressed control settles to.
export const PRESS_SCALE = 0.97;

// Reanimated 4 duration-based springs: `duration` is the *perceptual* time and
// the animation actually runs for about 1.5x that, so 100 ms perceptual is
// roughly 150 ms real. dampingRatio 1 is critically damped and
// overshootClamping guarantees no visible overshoot.
export const pressSpring: WithSpringConfig = {
  duration: 100,
  dampingRatio: 1,
  overshootClamping: true,
  reduceMotion: ReduceMotion.System,
};

export const selectSpring: WithSpringConfig = {
  duration: 140,
  dampingRatio: 1,
  overshootClamping: true,
  reduceMotion: ReduceMotion.System,
};

export interface Motion {
  // The system "Reduce Motion" setting.
  reduced: boolean;
  // Scale a pressed control animates to (1 = no scale).
  pressScale: number;
  // Color / state transitions: instant under Reduce Motion.
  timing: (ms: number) => number;
  // Opacity fades: kept, but never longer than 100 ms under Reduce Motion.
  fade: (ms: number) => number;
  // Translation distances (px): none under Reduce Motion.
  distance: (px: number) => number;
}

// Wraps the system Reduce Motion flag. Under Reduce Motion, translate and scale
// animations are off and color / opacity changes are instant or <= 100 ms.
export function useMotion(): Motion {
  const reduced = useReducedMotion();
  return useMemo<Motion>(
    () => ({
      reduced,
      pressScale: reduced ? 1 : PRESS_SCALE,
      timing: (ms) => (reduced ? 0 : ms),
      fade: (ms) => (reduced ? Math.min(ms, 100) : ms),
      distance: (px) => (reduced ? 0 : px),
    }),
    [reduced]
  );
}

import { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { pressSpring, useMotion } from '../../lib/motion';

// Shared press feedback: scale to 0.97 on press-in, back to 1 on press-out,
// critically damped (no overshoot). Spread `onPressIn` / `onPressOut` on the
// Pressable and apply `style` to an Animated.View around it. Scale is disabled
// under Reduce Motion.
export function usePressScale() {
  const { pressScale } = useMotion();
  const scale = useSharedValue(1);

  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));

  return {
    style,
    onPressIn: () => scale.set(withSpring(pressScale, pressSpring)),
    onPressOut: () => scale.set(withSpring(1, pressSpring)),
  };
}

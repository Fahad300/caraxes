import { useEffect } from 'react';
import {
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { duration, easeOut, useMotion } from '../../lib/motion';
import { accent, brand, functionalDark } from '../../lib/theme';

// The selected treatment shared by OptionCard and ChipGroup:
// unselected = elevated fill + border, selected = quiet ember wash +
// ember border. Only colors animate, so layout never shifts.
export function useSelectable(selected: boolean) {
  const { reduced } = useMotion();
  const progress = useSharedValue(selected ? 1 : 0);

  useEffect(() => {
    progress.set(
      withTiming(selected ? 1 : 0, { duration: reduced ? 0 : duration.fast, easing: easeOut })
    );
  }, [selected, reduced, progress]);

  const colorStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(progress.get(), [0, 1], [functionalDark.elevated, accent.emberWash]),
    borderColor: interpolateColor(progress.get(), [0, 1], [functionalDark.border, brand.red]),
  }));

  // 0 -> 1 with selection, for fading in affordances such as the check.
  const markStyle = useAnimatedStyle(() => ({ opacity: progress.get() }));

  return { colorStyle, markStyle };
}

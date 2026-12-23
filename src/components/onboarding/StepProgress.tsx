import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { duration, easeOut, useMotion } from '../../lib/motion';
import { brand, functionalDark, spacing } from '../../lib/theme';

interface Props {
  total: number;
  current: number; // 1-based
}

type SegmentState = 'done' | 'active' | 'upcoming';

// Segmented progress. Completed = ember, the active segment = bright ember,
// upcoming = border.
export function StepProgress({ total, current }: Props) {
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={`Step ${current} of ${total}`}
      accessibilityValue={{ min: 1, max: total, now: current }}
      style={styles.row}
    >
      {Array.from({ length: total }, (_, i) => {
        const step = i + 1;
        const state: SegmentState = step < current ? 'done' : step === current ? 'active' : 'upcoming';
        return <Segment key={step} state={state} />;
      })}
    </View>
  );
}

function Segment({ state }: { state: SegmentState }) {
  const { reduced } = useMotion();
  const fill = useSharedValue(state === 'upcoming' ? 0 : 1);
  const bright = useSharedValue(state === 'active' ? 1 : 0);

  useEffect(() => {
    const config = { duration: reduced ? 0 : duration.base, easing: easeOut };
    fill.set(withTiming(state === 'upcoming' ? 0 : 1, config));
    bright.set(withTiming(state === 'active' ? 1 : 0, config));
  }, [state, reduced, fill, bright]);

  const fillStyle = useAnimatedStyle(() => ({
    width: `${fill.get() * 100}%`,
    backgroundColor: interpolateColor(bright.get(), [0, 1], [brand.red, brand.redBright]),
  }));

  return (
    <View style={styles.track}>
      <Animated.View style={[styles.fill, fillStyle]} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.xs },
  track: { flex: 1, height: 4, borderRadius: 2, overflow: 'hidden', backgroundColor: functionalDark.border },
  fill: { height: '100%', borderRadius: 2 },
});

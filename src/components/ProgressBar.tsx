import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, View } from 'react-native';

import { functional, progressGradient } from '../lib/theme';

interface Props {
  // 0..1; values outside the range are clamped.
  fraction: number;
  height?: number;
  label?: string;
}

export function ProgressBar({ fraction, height = 8, label }: Props) {
  const clamped = Math.min(1, Math.max(0, fraction));
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(clamped * 100) }}
      style={[styles.track, { height, borderRadius: height / 2 }]}
    >
      {clamped > 0 ? (
        <LinearGradient
          colors={progressGradient}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={{ width: `${clamped * 100}%`, minWidth: height, height, borderRadius: height / 2 }}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  track: { backgroundColor: functional.border, overflow: 'hidden' },
});

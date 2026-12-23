import { Pressable, StyleSheet, Text, View } from 'react-native';

import { tap } from '../lib/haptics';
import { REST_EXTEND_SECONDS, accent, functional, radius, spacing } from '../lib/theme';
import { formatDuration } from '../lib/time';
import { ProgressBar } from './ProgressBar';

interface Props {
  secondsLeft: number;
  totalSeconds: number;
  isActive: boolean;
  onSkip: () => void;
  onExtend: () => void;
}

// The rest countdown, big enough to read from the bench.
export function RestBanner({ secondsLeft, totalSeconds, isActive, onSkip, onExtend }: Props) {
  if (!isActive) return null;
  return (
    <View style={styles.banner}>
      <View style={styles.row}>
        <View
          style={styles.clock}
          accessible
          accessibilityLabel={`Rest, ${secondsLeft} seconds left`}
        >
          <Text style={styles.label}>Rest</Text>
          <Text style={styles.time}>{formatDuration(secondsLeft)}</Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Add ${REST_EXTEND_SECONDS} seconds`}
          style={({ pressed }) => [styles.action, pressed && styles.pressed]}
          onPress={() => {
            tap();
            onExtend();
          }}
        >
          <Text style={styles.actionText}>+{REST_EXTEND_SECONDS}s</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Skip rest"
          style={({ pressed }) => [styles.action, pressed && styles.pressed]}
          onPress={() => {
            tap();
            onSkip();
          }}
        >
          <Text style={styles.actionText}>Skip</Text>
        </Pressable>
      </View>
      <ProgressBar height={4} fraction={totalSeconds > 0 ? secondsLeft / totalSeconds : 0} label="Rest left" />
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    backgroundColor: accent.emberWash,
    borderWidth: 1,
    borderColor: accent.emberLine,
    borderRadius: radius.lg,
    padding: spacing.md,
    gap: 10,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  clock: { flex: 1, flexDirection: 'row', alignItems: 'baseline', gap: spacing.sm },
  label: { color: functional.textDim, fontSize: 15, fontWeight: '600' },
  time: { color: functional.text, fontSize: 32, fontWeight: '800', letterSpacing: -0.5, fontVariant: ['tabular-nums'] },
  action: {
    minHeight: 44,
    minWidth: 60,
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.md,
    backgroundColor: functional.raised,
    borderWidth: 1,
    borderColor: functional.border,
  },
  actionText: { color: functional.text, fontSize: 15, fontWeight: '700' },
  pressed: { opacity: 0.6 },
});

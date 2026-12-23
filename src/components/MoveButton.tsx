import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text } from 'react-native';

import { functional, radius, spacing } from '../lib/theme';

interface Props {
  direction: 'up' | 'down';
  disabled: boolean;
  onPress: () => void;
}

// Moves an exercise one place in its day's order.
export function MoveButton({ direction, disabled, onPress }: Props) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[styles.move, disabled && styles.disabled]}
    >
      <Ionicons name={direction === 'up' ? 'arrow-up' : 'arrow-down'} size={18} color={functional.text} />
      <Text style={styles.text}>{direction === 'up' ? 'Move up' : 'Move down'}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  move: {
    flex: 1,
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    borderRadius: radius.md,
    backgroundColor: functional.raised,
    borderWidth: 1,
    borderColor: functional.border,
  },
  disabled: { opacity: 0.35 },
  text: { color: functional.text, fontSize: 15, fontWeight: '600' },
});

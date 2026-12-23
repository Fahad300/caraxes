import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { functional, radius, spacing } from '../lib/theme';

interface Props {
  children: ReactNode;
  onPress?: () => void;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}

// The one card surface: a dark plate with a hairline edge. A button when it
// has an onPress.
export function Panel({ children, onPress, accessibilityLabel, style }: Props) {
  if (!onPress) return <View style={[styles.panel, style]}>{children}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={({ pressed }) => [styles.panel, style, pressed && styles.pressed]}
    >
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  panel: {
    backgroundColor: functional.elevated,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: functional.border,
    padding: spacing.lg,
    overflow: 'hidden',
  },
  pressed: { backgroundColor: functional.raised },
});

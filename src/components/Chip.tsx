import { Pressable, StyleSheet, Text } from 'react-native';

import { functional, radius, spacing } from '../lib/theme';

interface Props {
  label: string;
  selected: boolean;
  onPress: () => void;
}

// A compact single-choice pill; render several in a wrapping row.
export function Chip({ label, selected, onPress }: Props) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected, checked: selected }}
      onPress={onPress}
      style={[styles.chip, selected && styles.selected]}
    >
      <Text style={[styles.text, selected && styles.selectedText]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    minHeight: 44,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.xl,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: functional.border,
    backgroundColor: functional.elevated,
  },
  selected: { backgroundColor: functional.text, borderColor: functional.text },
  text: { color: functional.textDim, fontSize: 14, fontWeight: '600' },
  selectedText: { color: functional.background },
});

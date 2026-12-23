import { Pressable, StyleSheet, Text } from 'react-native';

import { selection } from '../lib/haptics';
import { accent, functional, radius, spacing } from '../lib/theme';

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
      onPress={() => {
        if (!selected) selection();
        onPress();
      }}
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
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: functional.border,
    backgroundColor: functional.raised,
  },
  selected: { backgroundColor: accent.ember, borderColor: accent.ember },
  text: { color: functional.textDim, fontSize: 14, fontWeight: '600' },
  selectedText: { color: accent.onEmber, fontWeight: '700' },
});

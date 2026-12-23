import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { selection } from '../../lib/haptics';
import { functionalDark, radius, spacing } from '../../lib/theme';
import { usePressScale } from './usePressScale';
import { useSelectable } from './useSelectable';

export interface ChipOption<T extends string | number> {
  value: T;
  label: string;
}

interface ChipGroupProps<T extends string | number> {
  options: ChipOption<T>[];
  value: T | null;
  onChange: (value: T) => void;
  label?: string;
}

// Single-select pills for short choices (week start, rest presets, target-date
// presets). Same selected treatment as OptionCard.
export function ChipGroup<T extends string | number>({ options, value, onChange, label }: ChipGroupProps<T>) {
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={styles.row}>
      {options.map((option) => (
        <Chip
          key={String(option.value)}
          label={option.label}
          selected={option.value === value}
          onPress={() => onChange(option.value)}
        />
      ))}
    </View>
  );
}

function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  const { style: pressStyle, onPressIn, onPressOut } = usePressScale();
  const { colorStyle } = useSelectable(selected);

  return (
    <Animated.View style={pressStyle}>
      <Pressable
        accessibilityRole="radio"
        accessibilityState={{ checked: selected, selected }}
        accessibilityLabel={label}
        onPressIn={onPressIn}
        onPressOut={onPressOut}
        onPress={() => {
          if (!selected) selection();
          onPress();
        }}
      >
        <Animated.View style={[styles.chip, colorStyle]}>
          <Text style={styles.label}>{label}</Text>
        </Animated.View>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: {
    minHeight: 44,
    minWidth: 44,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.xl,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    color: functionalDark.text,
    fontSize: 15,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
});

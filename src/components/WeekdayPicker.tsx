import { Pressable, StyleSheet, Text, View } from 'react-native';

import { selection } from '../lib/haptics';
import { WEEKDAY_LONG, WEEKDAY_SHORT } from '../lib/routine';
import { accent, functional, radius } from '../lib/theme';

const EVERY_DAY = [1, 2, 3, 4, 5, 6, 7];

interface Props {
  value: number[] | null; // null = every day
  onChange: (weekdays: number[] | null) => void;
}

export function WeekdayPicker({ value, onChange }: Props) {
  const days = value ?? EVERY_DAY;
  function toggle(weekday: number) {
    selection();
    const next = days.includes(weekday) ? days.filter((d) => d !== weekday) : [...days, weekday].sort();
    onChange(next.length === EVERY_DAY.length ? null : next);
  }
  return (
    <View style={styles.row}>
      {WEEKDAY_SHORT.map((label, i) => {
        const on = days.includes(i + 1);
        return (
          <Pressable
            key={label}
            accessibilityRole="checkbox"
            accessibilityLabel={WEEKDAY_LONG[i]}
            accessibilityState={{ checked: on }}
            onPress={() => toggle(i + 1)}
            style={[styles.day, on && styles.dayOn]}
          >
            <Text style={[styles.text, on && styles.textOn]}>{label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 4 },
  day: {
    flex: 1,
    height: 46,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.md,
    backgroundColor: functional.raised,
    borderWidth: 1,
    borderColor: functional.border,
  },
  dayOn: { backgroundColor: accent.ember, borderColor: accent.ember },
  text: { color: functional.textDim, fontSize: 13, fontWeight: '600' },
  textOn: { color: accent.onEmber, fontWeight: '800' },
});

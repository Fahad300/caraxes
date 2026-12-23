import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { selection } from '../lib/haptics';
import { accent, functional, radius, spacing } from '../lib/theme';
import type { DayProgress } from '../lib/useWeekProgress';

interface Props {
  days: DayProgress[];
  selectedDay: string | null; // routine day id
  onSelect: (dayId: string) => void;
}

// The week's training days: weekday, date, and how each one went. The open day
// is filled; today keeps an ember outline.
export function WeekStrip({ days, selectedDay, onSelect }: Props) {
  return (
    <View style={styles.row}>
      {days.map((d) => {
        const selected = selectedDay === d.key;
        const ink = selected ? accent.onEmber : functional.text;
        return (
          <Pressable
            key={d.key}
            accessibilityRole="button"
            accessibilityLabel={`${d.label} ${d.dateNumber}${d.done ? ', completed' : ''}${d.isToday ? ', today' : ''}`}
            accessibilityState={{ selected }}
            onPress={() => {
              selection();
              onSelect(d.key);
            }}
            style={[styles.day, d.isToday && styles.today, selected && styles.selected]}
          >
            <Text style={[styles.weekday, selected && { color: ink }]}>{d.shortLabel}</Text>
            <Text style={[styles.date, { color: ink }]}>{d.dateNumber}</Text>
            <View style={styles.mark}>
              {d.done ? (
                <Ionicons name="checkmark-circle" size={15} color={selected ? accent.onEmber : accent.ember} />
              ) : d.loggedSets > 0 ? (
                <View style={[styles.dot, selected && { backgroundColor: ink }]} />
              ) : null}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.sm },
  day: {
    flex: 1,
    minHeight: 76,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 1,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: functional.border,
    backgroundColor: functional.elevated,
  },
  today: { borderColor: accent.ember },
  selected: { backgroundColor: accent.ember, borderColor: accent.ember },
  weekday: { color: functional.textDim, fontSize: 13, fontWeight: '600' },
  date: { fontSize: 20, fontWeight: '800', fontVariant: ['tabular-nums'] },
  mark: { height: 16, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: accent.ember },
});

import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';

import type { DayProgress } from '../lib/useWeekProgress';
import { accent, functional } from '../lib/theme';

// The training week at a glance: done, partly done, today, still to come.
export function WeekPips({ days }: { days: DayProgress[] }) {
  return (
    <View style={styles.row}>
      {days.map((d) => {
        const partial = !d.done && d.loggedSets > 0;
        return (
          <View
            key={d.key}
            accessible
            accessibilityLabel={`${d.shortLabel}: ${d.loggedSets} of ${d.plannedSets} sets`}
            style={styles.day}
          >
            <View style={[styles.pip, d.isToday && styles.today, partial && styles.partial, d.done && styles.done]}>
              {d.done ? <Ionicons name="checkmark" size={16} color={accent.onEmber} /> : null}
              {partial ? <View style={styles.dot} /> : null}
            </View>
            <Text style={[styles.label, d.isToday && styles.labelToday]}>{d.shortLabel}</Text>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between' },
  day: { alignItems: 'center', gap: 4, minWidth: 36 },
  pip: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: functional.border,
    backgroundColor: functional.raised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  today: { borderColor: accent.ember },
  partial: { backgroundColor: accent.emberWash, borderColor: accent.ember },
  done: { backgroundColor: accent.ember, borderColor: accent.ember },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: accent.ember },
  label: { color: functional.textDim, fontSize: 12, fontWeight: '600' },
  labelToday: { color: functional.text, fontWeight: '800' },
});

import { Pressable, StyleSheet, Text, View } from 'react-native';

import { friendlyDate } from '../../lib/dates';
import { WEEKDAY_SHORT } from '../../lib/routine';
import { accent, functional, spacing } from '../../lib/theme';
import { weekdayOf } from '../../lib/trainer/days';

interface Props {
  days: { day: string; score: number | null }[];
  selected: string;
  today: string;
  onSelect: (day: string) => void;
}

const HEIGHT = 56;

// The last seven scores. Tapping one opens that day.
export function ScoreWeek({ days, selected, today, onSelect }: Props) {
  return (
    <View style={styles.row}>
      {days.map(({ day, score }) => {
        const on = day === selected;
        return (
          <Pressable
            key={day}
            accessibilityRole="button"
            accessibilityState={{ selected: on, disabled: score === null }}
            accessibilityLabel={`${friendlyDate(day, today)}: ${score === null ? 'nothing logged' : `${score} of 100`}`}
            disabled={score === null || on}
            onPress={() => onSelect(day)}
            style={styles.day}
          >
            <Text style={[styles.value, on && styles.on]}>{score ?? ''}</Text>
            <View style={styles.track}>
              <View style={[styles.fill, { height: Math.max(3, ((score ?? 0) / 100) * HEIGHT) }, on && styles.fillOn]} />
            </View>
            <Text style={[styles.label, on && styles.on]}>{WEEKDAY_SHORT[weekdayOf(day) - 1]}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignSelf: 'stretch' },
  day: { flex: 1, alignItems: 'center', gap: spacing.xs },
  value: { color: functional.textDim, fontSize: 13, fontWeight: '700', fontVariant: ['tabular-nums'], minHeight: 17 },
  track: { height: HEIGHT, justifyContent: 'flex-end' },
  fill: { width: 22, borderRadius: 5, backgroundColor: accent.emberLine },
  fillOn: { backgroundColor: accent.ember },
  label: { color: functional.textDim, fontSize: 13, fontWeight: '600' },
  on: { color: functional.text },
});

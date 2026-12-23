import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { selection } from '../lib/haptics';
import { accent, functional, radius, spacing } from '../lib/theme';
import { DAY_MINUTES, formatTime } from '../lib/time';

const STEP = 5;

interface Props {
  value: number; // minutes since midnight
  onChange: (minute: number) => void;
}

// A clock time set with the thumb: hours, minutes in fives, and AM or PM.
export function TimePicker({ value, onChange }: Props) {
  const hour = Math.floor(value / 60);
  const minute = value % 60;

  function set(next: number) {
    selection();
    onChange((next + DAY_MINUTES) % DAY_MINUTES);
  }
  // Minutes turn over by themselves, without dragging the hour along.
  const stepMinute = (by: number) => set(hour * 60 + ((Math.round(minute / STEP) * STEP + by + 60) % 60));

  return (
    <View style={styles.row} accessibilityLabel={formatTime(value)}>
      <Column label="Hour" value={String(hour % 12 || 12)} onUp={() => set(value + 60)} onDown={() => set(value - 60)} />
      <Text style={styles.colon}>:</Text>
      <Column
        label="Minute"
        value={String(minute).padStart(2, '0')}
        onUp={() => stepMinute(STEP)}
        onDown={() => stepMinute(-STEP)}
      />
      <View style={styles.half} accessibilityRole="radiogroup">
        {(['AM', 'PM'] as const).map((label) => {
          const on = (hour < 12) === (label === 'AM');
          return (
            <Pressable
              key={label}
              accessibilityRole="radio"
              accessibilityState={{ selected: on, checked: on }}
              onPress={() => (on ? undefined : set(value + DAY_MINUTES / 2))}
              style={[styles.period, on && styles.periodOn]}
            >
              <Text style={[styles.periodText, on && styles.periodTextOn]}>{label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function Column({ label, value, onUp, onDown }: { label: string; value: string; onUp: () => void; onDown: () => void }) {
  return (
    <View style={styles.column}>
      <Step icon="chevron-up" label={`${label} later`} onPress={onUp} />
      <Text style={styles.value}>{value}</Text>
      <Step icon="chevron-down" label={`${label} earlier`} onPress={onDown} />
    </View>
  );
}

function Step({ icon, label, onPress }: { icon: 'chevron-up' | 'chevron-down'; label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [styles.step, pressed && styles.pressed]}
    >
      <Ionicons name={icon} size={24} color={functional.text} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.md },
  column: { width: 96, alignItems: 'center', gap: spacing.xs },
  colon: { color: functional.textDim, fontSize: 44, fontWeight: '800', marginTop: -6 },
  value: { color: functional.text, fontSize: 52, fontWeight: '800', letterSpacing: -1, fontVariant: ['tabular-nums'] },
  step: {
    alignSelf: 'stretch',
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.md,
    backgroundColor: functional.raised,
    borderWidth: 1,
    borderColor: functional.border,
  },
  pressed: { opacity: 0.6 },
  half: { gap: spacing.sm, marginLeft: spacing.sm },
  period: {
    width: 64,
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.md,
    backgroundColor: functional.raised,
    borderWidth: 1,
    borderColor: functional.border,
  },
  periodOn: { backgroundColor: accent.ember, borderColor: accent.ember },
  periodText: { color: functional.textDim, fontSize: 16, fontWeight: '700' },
  periodTextOn: { color: accent.onEmber, fontWeight: '800' },
});

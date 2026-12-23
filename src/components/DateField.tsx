import { useRef, useState, type ComponentRef } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { dangerText, functional, radius, spacing } from '../lib/theme';

interface Props {
  label: string;
  // YYYY-MM-DD, or '' when empty / not a real date yet.
  value: string;
  onChange: (iso: string) => void;
}

function toIso(day: string, month: string, year: string): string {
  if (year.length !== 4) return '';
  const y = Number(year);
  const m = Number(month);
  const d = Number(day);
  if (!Number.isInteger(y) || !Number.isInteger(m) || !Number.isInteger(d)) return '';
  if (m < 1 || m > 12 || d < 1) return '';
  const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
  if (d > daysInMonth) return '';
  return `${year}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

// Day / month / year typed as three number fields. No native date picker, so
// it behaves the same everywhere and is quick to type for a birth date.
export function DateField({ label, value, onChange }: Props) {
  const [day, setDay] = useState(value ? value.slice(8, 10) : '');
  const [month, setMonth] = useState(value ? value.slice(5, 7) : '');
  const [year, setYear] = useState(value ? value.slice(0, 4) : '');
  const monthRef = useRef<ComponentRef<typeof TextInput>>(null);
  const yearRef = useRef<ComponentRef<typeof TextInput>>(null);

  const digits = (text: string) => text.replace(/\D/g, '');

  function changeDay(text: string) {
    const next = digits(text).slice(0, 2);
    setDay(next);
    onChange(toIso(next, month, year));
    if (next.length === 2) monthRef.current?.focus();
  }

  function changeMonth(text: string) {
    const next = digits(text).slice(0, 2);
    setMonth(next);
    onChange(toIso(day, next, year));
    if (next.length === 2) yearRef.current?.focus();
  }

  function changeYear(text: string) {
    const next = digits(text).slice(0, 4);
    setYear(next);
    onChange(toIso(day, month, next));
  }

  const complete = day.length > 0 && month.length > 0 && year.length === 4;
  const invalid = complete && value === '';

  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.row}>
        <TextInput
          accessibilityLabel={`${label}, day`}
          value={day}
          onChangeText={changeDay}
          placeholder="DD"
          placeholderTextColor={functional.textFaint}
          keyboardType="number-pad"
          maxLength={2}
          style={[styles.input, styles.small, invalid && styles.invalid]}
        />
        <TextInput
          ref={monthRef}
          accessibilityLabel={`${label}, month`}
          value={month}
          onChangeText={changeMonth}
          placeholder="MM"
          placeholderTextColor={functional.textFaint}
          keyboardType="number-pad"
          maxLength={2}
          style={[styles.input, styles.small, invalid && styles.invalid]}
        />
        <TextInput
          ref={yearRef}
          accessibilityLabel={`${label}, year`}
          value={year}
          onChangeText={changeYear}
          placeholder="YYYY"
          placeholderTextColor={functional.textFaint}
          keyboardType="number-pad"
          maxLength={4}
          style={[styles.input, styles.year, invalid && styles.invalid]}
        />
      </View>
      {invalid ? <Text style={styles.hint}>That isn&apos;t a real date.</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.xs },
  label: { color: functional.textDim, fontSize: 13, fontWeight: '600' },
  row: { flexDirection: 'row', gap: spacing.sm },
  input: {
    minHeight: 52,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: functional.border,
    backgroundColor: functional.elevated,
    color: functional.text,
    fontSize: 16,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  small: { width: 64 },
  year: { flex: 1, minWidth: 0 },
  invalid: { borderColor: dangerText },
  hint: { color: dangerText, fontSize: 14 },
});

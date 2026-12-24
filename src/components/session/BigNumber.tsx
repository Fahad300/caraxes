import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { selection } from '../../lib/haptics';
import { accent, functional, radius } from '../../lib/theme';

interface Props {
  label: string;
  value: number;
  step: number;
  max: number;
  stacked?: boolean; // on a row of its own
  decimals?: boolean;
  onChange: (next: number) => void;
}

// Minus, a number you can also type into, plus. Sized for a tired thumb.
export function BigNumber({ label, value, step, max, decimals, stacked, onChange }: Props) {
  // While typing, the raw text wins so "62." isn't rewritten under you.
  const [text, setText] = useState<string | null>(null);

  function move(by: number) {
    const next = Math.min(max, Math.max(0, Math.round((value + by) * 100) / 100));
    if (next === value) return;
    selection();
    setText(null);
    onChange(next);
  }

  function type(raw: string) {
    setText(raw);
    const parsed = decimals ? parseFloat(raw.replace(',', '.')) : parseInt(raw, 10);
    if (Number.isFinite(parsed) && parsed >= 0) onChange(Math.min(max, parsed));
  }

  return (
    <View style={stacked ? styles.stacked : styles.wrap}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.row}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${step} less, ${label}`}
          disabled={value <= 0}
          accessibilityState={{ disabled: value <= 0 }}
          onPress={() => move(-step)}
          style={({ pressed }) => [styles.button, pressed && styles.pressed, value <= 0 && styles.disabled]}
        >
          <Ionicons name="remove" size={24} color={functional.text} />
        </Pressable>
        <TextInput
          accessibilityLabel={label}
          value={text ?? String(value)}
          onFocus={() => setText(String(value))}
          onBlur={() => setText(null)}
          onChangeText={type}
          keyboardType={decimals ? 'decimal-pad' : 'number-pad'}
          selectTextOnFocus
          selectionColor={accent.ember}
          maxLength={6}
          maxFontSizeMultiplier={1.1}
          style={styles.value}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${step} more, ${label}`}
          onPress={() => move(step)}
          style={({ pressed }) => [styles.button, pressed && styles.pressed]}
        >
          <Ionicons name="add" size={24} color={functional.text} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, minWidth: 0, gap: 4 },
  stacked: { alignSelf: 'stretch', gap: 4 },
  label: { color: functional.textDim, fontSize: 13, fontWeight: '600', textAlign: 'center' },
  row: { flexDirection: 'row', alignItems: 'center' },
  button: {
    width: 48,
    height: 56,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: functional.raised,
    borderWidth: 1,
    borderColor: functional.border,
  },
  pressed: { backgroundColor: accent.emberLine },
  disabled: { opacity: 0.35 },
  value: {
    flex: 1,
    minWidth: 0,
    height: 56,
    padding: 0,
    textAlign: 'center',
    color: functional.text,
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: -0.5,
    fontVariant: ['tabular-nums'],
  },
});

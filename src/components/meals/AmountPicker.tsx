import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { selection } from '../../lib/haptics';
import { parseNumber } from '../../lib/onboarding';
import { accent, functional, radius, spacing } from '../../lib/theme';
import { Chip } from '../Chip';

export interface Serving {
  label: string;
  grams: number;
}

interface Props {
  serving: Serving | null;
  initialGrams: number;
  onChange: (grams: number | null) => void; // null while the amount makes no sense
}

const MAX_GRAMS = 5000;
const tidy = (n: number) => String(Math.round(n * 100) / 100);

// How much you ate: in servings ("2 x 1 large egg") or in grams.
export function AmountPicker({ serving, initialGrams, onChange }: Props) {
  const [inServings, setInServings] = useState(serving !== null);
  const unit = inServings && serving ? serving.grams : 1;
  const [text, setText] = useState(tidy(initialGrams / unit));

  function change(next: string, per = unit) {
    setText(next);
    const n = parseNumber(next);
    const grams = n === null ? null : n * per;
    onChange(grams !== null && grams > 0 && grams <= MAX_GRAMS ? Math.round(grams * 10) / 10 : null);
  }

  function step(by: number) {
    selection();
    const now = parseNumber(text) ?? 0;
    change(tidy(Math.max(by > 0 ? by : -by, now + by)));
  }

  // The same amount, counted the other way.
  function switchTo(servings: boolean) {
    if (!serving || servings === inServings) return;
    const grams = (parseNumber(text) ?? 0) * unit;
    const per = servings ? serving.grams : 1;
    setInServings(servings);
    change(tidy(grams / per), per);
  }

  const by = inServings && serving ? 0.5 : 10;
  return (
    <View style={styles.wrap}>
      {serving ? (
        <View style={styles.units} accessibilityRole="radiogroup">
          <Chip label={`${serving.label} (${tidy(serving.grams)} g)`} selected={inServings} onPress={() => switchTo(true)} />
          <Chip label="Grams" selected={!inServings} onPress={() => switchTo(false)} />
        </View>
      ) : null}
      <View style={styles.row}>
        <Pressable accessibilityRole="button" accessibilityLabel="Less" onPress={() => step(-by)} style={styles.step}>
          <Ionicons name="remove" size={24} color={functional.text} />
        </Pressable>
        <View style={styles.amount}>
          <TextInput
            value={text}
            onChangeText={(t) => change(t)}
            keyboardType="decimal-pad"
            selectTextOnFocus
            selectionColor={accent.ember}
            accessibilityLabel={inServings ? 'Number of servings' : 'Amount in grams'}
            style={styles.input}
          />
          <Text style={styles.unit}>{!inServings ? 'g' : parseNumber(text) === 1 ? 'serving' : 'servings'}</Text>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="More" onPress={() => step(by)} style={styles.step}>
          <Ionicons name="add" size={24} color={functional.text} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.md },
  units: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  row: { flexDirection: 'row', gap: spacing.sm },
  step: {
    width: 56,
    height: 56,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.lg,
    backgroundColor: functional.raised,
    borderWidth: 1,
    borderColor: functional.border,
  },
  amount: {
    flex: 1,
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: functional.border,
    backgroundColor: functional.background,
  },
  input: {
    minWidth: 56,
    maxWidth: 96,
    height: 54,
    color: functional.text,
    fontSize: 22,
    fontWeight: '800',
    textAlign: 'right',
    fontVariant: ['tabular-nums'],
  },
  unit: { color: functional.textDim, fontSize: 16, fontWeight: '600' },
});

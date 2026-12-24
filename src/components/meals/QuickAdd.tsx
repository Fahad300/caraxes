import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { useLogFoods } from '../../lib/foods';
import { success } from '../../lib/haptics';
import { SLOT_LABEL, type MealSlot } from '../../lib/meals';
import { parseNumber } from '../../lib/onboarding';
import { dangerText, spacing } from '../../lib/theme';
import { useTimeToLog } from '../../lib/useTimeToLog';
import { Button } from '../Button';
import { TextField } from '../TextField';

const MAX_PROTEIN_G = 500;
const MAX_KCAL = 5000;

// For a meal you only know the numbers of.
export function QuickAdd({ slot, onDone }: { slot: MealSlot; onDone: () => void }) {
  const [protein, setProtein] = useState('');
  const [kcal, setKcal] = useState('');
  const [label, setLabel] = useState('');
  const [error, setError] = useState<string | null>(null);
  const log = useLogFoods();
  const timed = useTimeToLog();

  function submit() {
    const p = parseNumber(protein);
    if (p === null || p < 0 || p > MAX_PROTEIN_G) return setError(`Enter protein in grams, between 0 and ${MAX_PROTEIN_G}.`);
    const k = kcal.trim() === '' ? null : parseNumber(kcal);
    if (kcal.trim() !== '' && (k === null || k < 0 || k > MAX_KCAL)) {
      return setError(`Calories should be between 0 and ${MAX_KCAL}, or left empty.`);
    }
    setError(null);
    const food = {
      label: label.trim() || SLOT_LABEL[slot],
      quantity_g: null,
      kcal: k === null ? null : Math.round(k),
      protein_g: Math.round(p * 10) / 10,
      carbs_g: null,
      fat_g: null,
      food_id: null,
    };
    log.mutate(
      { slot, foods: [food] },
      {
        onSuccess: () => {
          success();
          timed('typed');
          onDone();
        },
        onError: (e) => setError(e.message),
      }
    );
  }

  return (
    <View style={styles.form}>
      <View style={styles.row}>
        <View style={styles.half}>
          <TextField label="Protein (g)" value={protein} onChangeText={setProtein} keyboardType="decimal-pad" placeholder="e.g. 30" />
        </View>
        <View style={styles.half}>
          <TextField label="Calories (optional)" value={kcal} onChangeText={setKcal} keyboardType="number-pad" placeholder="e.g. 450" />
        </View>
      </View>
      <TextField
        label="Name (optional)"
        value={label}
        onChangeText={setLabel}
        placeholder="e.g. Lunch at work"
        returnKeyType="done"
        onSubmitEditing={submit}
      />
      {error ? (
        <Text style={styles.error} accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}
      <Button label="Add it" variant="secondary" onPress={submit} loading={log.isPending} />
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: spacing.md },
  row: { flexDirection: 'row', gap: spacing.md },
  half: { flex: 1 },
  error: { color: dangerText, fontSize: 15 },
});

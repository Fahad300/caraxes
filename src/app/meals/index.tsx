import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '../../components/Button';
import { ProgressBar } from '../../components/ProgressBar';
import { TextField } from '../../components/TextField';
import { todayKey, useAddFoodLog, useFoodLogs, useRemoveFoodLog } from '../../lib/data';
import { parseNumber } from '../../lib/onboarding';
import { useProfile } from '../../lib/profile';
import { dangerText, functional, radius, spacing } from '../../lib/theme';
import { clockTime } from '../../lib/time';

const MAX_PROTEIN_G = 500;
const MAX_KCAL = 5000;

const sum = (values: (number | null)[]) => values.reduce<number>((a, v) => a + (v ?? 0), 0);

export default function MealsScreen() {
  const logs = useFoodLogs(todayKey()).data ?? [];
  const profile = useProfile().data;
  const add = useAddFoodLog();
  const remove = useRemoveFoodLog();

  const [protein, setProtein] = useState('');
  const [kcal, setKcal] = useState('');
  const [label, setLabel] = useState('');
  const [error, setError] = useState<string | null>(null);

  const proteinG = sum(logs.map((l) => l.protein_g));
  const kcalTotal = sum(logs.map((l) => l.kcal));
  const proteinLow = profile?.protein_target_low_g;
  const proteinHigh = profile?.protein_target_high_g;
  const kcalTarget = profile?.calorie_target;

  function quickAdd() {
    const p = parseNumber(protein);
    if (p === null || p < 0 || p > MAX_PROTEIN_G) {
      setError(`Enter protein in grams, between 0 and ${MAX_PROTEIN_G}.`);
      return;
    }
    const k = kcal.trim() === '' ? null : parseNumber(kcal);
    if (kcal.trim() !== '' && (k === null || k < 0 || k > MAX_KCAL)) {
      setError(`Calories should be between 0 and ${MAX_KCAL}, or left empty.`);
      return;
    }
    setError(null);
    add.mutate(
      { proteinG: Math.round(p * 10) / 10, kcal: k === null ? null : Math.round(k), label: label.trim() || 'Meal' },
      {
        onSuccess: () => {
          setProtein('');
          setKcal('');
          setLabel('');
        },
        onError: (e) => setError(e.message),
      }
    );
  }

  function confirmRemove(id: string, name: string) {
    Alert.alert('Remove this entry?', `"${name}" will be removed from today.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: () => remove.mutate(id, { onError: (e) => Alert.alert("Couldn't remove", e.message) }),
      },
    ]);
  }

  return (
    <View style={styles.container}>
      <FlatList
        data={logs}
        keyExtractor={(l) => l.id}
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={
          <View style={styles.header}>
            <View style={styles.totals}>
              <View style={styles.total}>
                <Text style={styles.totalLabel}>Protein</Text>
                <Text style={styles.totalValue}>{Math.round(proteinG)} g</Text>
                <Text style={styles.totalCaption}>
                  {proteinLow && proteinHigh ? `Target ${proteinLow}-${proteinHigh} g` : ' '}
                </Text>
                <ProgressBar fraction={proteinLow ? proteinG / proteinLow : 0} />
              </View>
              <View style={styles.total}>
                <Text style={styles.totalLabel}>Calories</Text>
                <Text style={styles.totalValue}>{Math.round(kcalTotal).toLocaleString()}</Text>
                <Text style={styles.totalCaption}>
                  {kcalTarget ? `Target ${kcalTarget.toLocaleString()} kcal` : ' '}
                </Text>
                <ProgressBar fraction={kcalTarget ? kcalTotal / kcalTarget : 0} />
              </View>
            </View>

            <Button label="Log a saved food" onPress={() => router.push('/meals/foods')} />

            <View style={styles.quick}>
              <Text style={styles.sectionTitle}>Quick log</Text>
              <View style={styles.row}>
                <View style={styles.half}>
                  <TextField
                    label="Protein (g)"
                    value={protein}
                    onChangeText={(t) => {
                      setProtein(t);
                      setError(null);
                    }}
                    keyboardType="decimal-pad"
                    placeholder="e.g. 30"
                  />
                </View>
                <View style={styles.half}>
                  <TextField
                    label="Calories (optional)"
                    value={kcal}
                    onChangeText={setKcal}
                    keyboardType="number-pad"
                    placeholder="e.g. 450"
                  />
                </View>
              </View>
              <TextField
                label="Meal (optional)"
                value={label}
                onChangeText={setLabel}
                placeholder="e.g. Lunch"
                returnKeyType="done"
                onSubmitEditing={quickAdd}
              />
              {error ? (
                <Text style={styles.error} accessibilityLiveRegion="polite">
                  {error}
                </Text>
              ) : null}
              <Button label="Add" variant="secondary" onPress={quickAdd} loading={add.isPending} />
            </View>

            <Text style={styles.sectionTitle}>Today</Text>
          </View>
        }
        ListEmptyComponent={<Text style={styles.empty}>Nothing logged today yet.</Text>}
        renderItem={({ item }) => (
          <Pressable
            accessibilityRole="button"
            accessibilityHint="Opens remove for this entry"
            onPress={() => confirmRemove(item.id, item.label)}
            style={styles.entry}
          >
            <View style={styles.entryText}>
              <Text style={styles.entryLabel}>{item.label}</Text>
              <Text style={styles.entryMeta}>
                {clockTime(item.logged_at)}
                {item.kcal !== null ? ` · ${Math.round(item.kcal)} kcal` : ''}
              </Text>
            </View>
            <Text style={styles.entryProtein}>{item.protein_g} g</Text>
          </Pressable>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: functional.background },
  list: { padding: spacing.lg, gap: spacing.sm },
  header: { gap: spacing.xl, marginBottom: spacing.sm },
  totals: { flexDirection: 'row', gap: spacing.md },
  total: {
    flex: 1,
    padding: spacing.md,
    borderRadius: radius.xl,
    backgroundColor: functional.elevated,
    gap: spacing.xxs,
  },
  totalLabel: { color: functional.textDim, fontSize: 12, fontWeight: '600' },
  totalValue: { color: functional.text, fontSize: 26, fontWeight: '800', fontVariant: ['tabular-nums'] },
  totalCaption: { color: functional.textFaint, fontSize: 12, marginBottom: spacing.xs },
  quick: { gap: spacing.md },
  row: { flexDirection: 'row', gap: spacing.md },
  half: { flex: 1 },
  sectionTitle: { color: functional.text, fontSize: 16, fontWeight: '800' },
  error: { color: dangerText, fontSize: 14 },
  empty: { color: functional.textDim, textAlign: 'center', marginTop: spacing.lg },
  entry: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 56,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    backgroundColor: functional.elevated,
    gap: spacing.md,
  },
  entryText: { flex: 1, gap: 2 },
  entryLabel: { color: functional.text, fontSize: 15, fontWeight: '700' },
  entryMeta: { color: functional.textDim, fontSize: 12, fontVariant: ['tabular-nums'] },
  entryProtein: { color: functional.text, fontSize: 15, fontWeight: '700', fontVariant: ['tabular-nums'] },
});

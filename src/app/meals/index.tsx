import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, FlatList, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Button } from '../../components/Button';
import { EntryRow } from '../../components/EntryRow';
import { PrimaryButton } from '../../components/onboarding/PrimaryButton';
import { Panel } from '../../components/Panel';
import { ProgressBar } from '../../components/ProgressBar';
import { SectionTitle } from '../../components/SectionTitle';
import { TextField } from '../../components/TextField';
import { todayKey, useAddFoodLog, useFoodLogs, useRemoveFoodLog } from '../../lib/data';
import { useRecentMeals, type RecentMeal } from '../../lib/foods';
import { success } from '../../lib/haptics';
import { parseNumber } from '../../lib/onboarding';
import { useProfile } from '../../lib/profile';
import { accent, dangerText, functional, radius, spacing } from '../../lib/theme';
import { FLAME_ROOM } from '../../lib/trainer/flame';
import { clockTime } from '../../lib/time';

const MAX_PROTEIN_G = 500;
const MAX_KCAL = 5000;

const sum = (values: (number | null)[]) => values.reduce<number>((a, v) => a + (v ?? 0), 0);

export default function MealsScreen() {
  const logs = useFoodLogs(todayKey()).data ?? [];
  const profile = useProfile().data;
  const recent = useRecentMeals().data ?? [];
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
          success();
          setProtein('');
          setKcal('');
          setLabel('');
        },
        onError: (e) => setError(e.message),
      }
    );
  }

  function logAgain(meal: RecentMeal) {
    add.mutate(
      { proteinG: meal.protein_g, kcal: meal.kcal, label: meal.label },
      { onSuccess: success, onError: (e) => Alert.alert("Couldn't log meal", e.message) }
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
    <FlatList
      style={styles.container}
      data={logs}
      keyExtractor={(l) => l.id}
      contentContainerStyle={styles.list}
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
      ListHeaderComponent={
        <View style={styles.header}>
          <View style={styles.totals}>
            <Image source={require('../../../assets/art/feast.png')} style={styles.feast} accessibilityIgnoresInvertColors />
            <View style={styles.total}>
              <Text style={styles.totalLabel}>Protein</Text>
              <Text style={styles.totalValue}>
                {Math.round(proteinG)}
                <Text style={styles.totalUnit}>
                  {proteinLow && proteinHigh ? ` of ${proteinLow}-${proteinHigh} g` : ' g'}
                </Text>
              </Text>
              <ProgressBar fraction={proteinLow ? proteinG / proteinLow : 0} label="Protein today" />
            </View>
            <View style={styles.total}>
              <Text style={styles.totalLabel}>Calories</Text>
              <Text style={styles.totalValue}>
                {Math.round(kcalTotal).toLocaleString()}
                <Text style={styles.totalUnit}>{kcalTarget ? ` of ${kcalTarget.toLocaleString()}` : ' kcal'}</Text>
              </Text>
              <ProgressBar fraction={kcalTarget ? kcalTotal / kcalTarget : 0} label="Calories today" />
            </View>
          </View>

          {recent.length > 0 ? (
            <View style={styles.block}>
              <SectionTitle>Log again</SectionTitle>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={styles.recentScroll}
                contentContainerStyle={styles.recent}
                keyboardShouldPersistTaps="handled"
              >
                {recent.map((meal) => (
                  <Pressable
                    key={`${meal.label}-${meal.protein_g}-${meal.kcal}`}
                    accessibilityRole="button"
                    accessibilityLabel={`Log ${meal.label} again, ${meal.protein_g} grams of protein`}
                    disabled={add.isPending}
                    onPress={() => logAgain(meal)}
                    style={({ pressed }) => [styles.meal, pressed && styles.pressed]}
                  >
                    <Text style={styles.mealName} numberOfLines={1}>
                      {meal.label}
                    </Text>
                    <Text style={styles.mealDetail}>
                      {meal.protein_g} g{meal.kcal !== null ? `, ${Math.round(meal.kcal)} kcal` : ''}
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>
            </View>
          ) : null}

          <PrimaryButton label="Choose a saved food" onPress={() => router.push('/meals/foods')} />

          <Panel style={styles.block}>
            <SectionTitle>Or type it in</SectionTitle>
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
            <Button label="Add meal" variant="secondary" onPress={quickAdd} loading={add.isPending} />
          </Panel>

          <SectionTitle>Today</SectionTitle>
        </View>
      }
      ListEmptyComponent={<Text style={styles.empty}>Nothing logged yet. Your meals will be listed here.</Text>}
      renderItem={({ item }) => (
        <EntryRow
          title={item.label}
          detail={`${clockTime(item.logged_at)}${item.kcal !== null ? `, ${Math.round(item.kcal)} kcal` : ''}`}
          value={`${item.protein_g} g`}
          deleteLabel={`Remove ${item.label}`}
          onDelete={() => confirmRemove(item.id, item.label)}
        />
      )}
    />
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: functional.background },
  list: { padding: spacing.lg, paddingBottom: FLAME_ROOM + spacing.xxl, gap: spacing.sm },
  header: { gap: spacing.xl, marginBottom: spacing.xs },
  totals: {
    padding: spacing.lg,
    gap: spacing.lg,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: functional.border,
    backgroundColor: functional.elevated,
    overflow: 'hidden',
  },
  feast: { position: 'absolute', right: -34, top: -30, width: 170, height: 170, resizeMode: 'contain', opacity: 0.55 },
  total: { gap: 4 },
  totalLabel: { color: functional.textDim, fontSize: 14, fontWeight: '600' },
  totalValue: {
    color: functional.text,
    fontSize: 32,
    fontWeight: '800',
    letterSpacing: -0.5,
    fontVariant: ['tabular-nums'],
    marginBottom: 2,
  },
  totalUnit: { color: functional.textDim, fontSize: 16, fontWeight: '600', letterSpacing: 0 },
  block: { gap: spacing.md },
  recentScroll: { marginHorizontal: -spacing.lg },
  recent: { gap: spacing.sm, paddingHorizontal: spacing.lg },
  meal: {
    minHeight: 60,
    minWidth: 120,
    maxWidth: 190,
    justifyContent: 'center',
    paddingHorizontal: 14,
    borderRadius: radius.lg,
    backgroundColor: accent.emberWash,
    borderWidth: 1,
    borderColor: accent.emberLine,
  },
  mealName: { color: functional.text, fontSize: 15, fontWeight: '700' },
  mealDetail: { color: functional.textDim, fontSize: 14, fontVariant: ['tabular-nums'] },
  pressed: { opacity: 0.6 },
  row: { flexDirection: 'row', gap: spacing.md },
  half: { flex: 1 },
  error: { color: dangerText, fontSize: 15 },
  empty: { color: functional.textDim, fontSize: 15 },
});

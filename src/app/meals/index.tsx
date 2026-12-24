import { Image, ScrollView, StyleSheet, Text, View } from 'react-native';

import { MealCard } from '../../components/meals/MealCard';
import { ProgressBar } from '../../components/ProgressBar';
import { todayKey, useFoodLogs } from '../../lib/data';
import { useRecentFoods, useSavedMeals } from '../../lib/foods';
import { MEAL_SLOTS, slotOfItem, slotOfLog, totalsOf } from '../../lib/meals';
import { useProfile } from '../../lib/profile';
import { functional, radius, spacing } from '../../lib/theme';
import { formatTime } from '../../lib/time';
import { FLAME_ROOM } from '../../lib/trainer/flame';
import { useTodayPlan } from '../../lib/usePlan';

// Today's food, meal by meal. The same meals are in the routine: logging food
// here ticks them off there.
export default function MealsScreen() {
  const logs = useFoodLogs(todayKey()).data ?? [];
  const profile = useProfile().data;
  const saved = useSavedMeals().data ?? [];
  const recent = useRecentFoods();
  const { entries } = useTodayPlan();

  const totals = totalsOf(logs);
  const proteinLow = profile?.protein_target_low_g;
  const proteinHigh = profile?.protein_target_high_g;
  const kcalTarget = profile?.calorie_target;

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.totals}>
        <Image source={require('../../../assets/art/feast.png')} style={styles.feast} accessibilityIgnoresInvertColors />
        <View style={styles.total}>
          <Text style={styles.totalLabel}>Calories</Text>
          <Text style={styles.totalValue}>
            {totals.kcal.toLocaleString()}
            <Text style={styles.totalUnit}>{kcalTarget ? ` of ${kcalTarget.toLocaleString()}` : ' kcal'}</Text>
          </Text>
          <ProgressBar fraction={kcalTarget ? totals.kcal / kcalTarget : 0} label="Calories today" />
        </View>
        <View style={styles.total}>
          <Text style={styles.totalLabel}>Protein</Text>
          <Text style={styles.totalValue}>
            {totals.protein}
            <Text style={styles.totalUnit}>{proteinLow && proteinHigh ? ` of ${proteinLow}-${proteinHigh} g` : ' g'}</Text>
          </Text>
          <ProgressBar fraction={proteinLow ? totals.protein / proteinLow : 0} label="Protein today" />
        </View>
        <Text style={styles.rest}>
          Carbs {totals.carbs} g, fat {totals.fat} g
          {totals.partial ? '. Some food was logged without all its numbers.' : ''}
        </Text>
      </View>

      {MEAL_SLOTS.map((slot) => {
        const planned = entries.find((e) => e.item.kind === 'meal' && slotOfItem(e.item) === slot);
        return (
          <MealCard
            key={slot}
            slot={slot}
            time={planned ? formatTime(planned.minute) : null}
            logs={logs.filter((l) => slotOfLog(l) === slot)}
            saved={saved.filter((m) => m.slot === slot)}
            recent={recent?.[slot] ?? []}
          />
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: functional.background },
  content: { padding: spacing.lg, paddingBottom: FLAME_ROOM + spacing.xxl, gap: spacing.md },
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
  rest: { color: functional.textDim, fontSize: 14, fontWeight: '600', fontVariant: ['tabular-nums'] },
});

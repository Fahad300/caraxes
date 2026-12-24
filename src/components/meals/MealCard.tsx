import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import { useLogFoods, type NewFoodLog, type SavedMeal } from '../../lib/foods';
import { success } from '../../lib/haptics';
import { SLOT_LABEL, totalsOf, type FoodLog, type MealSlot } from '../../lib/meals';
import { mealHref } from '../../lib/reminders';
import { accent, functional, radius, spacing } from '../../lib/theme';
import { Panel } from '../Panel';

const MAX_OPTIONS = 4;

interface Props {
  slot: MealSlot;
  time: string | null; // when your routine has it
  logs: FoodLog[];
  saved: SavedMeal[];
  recent: NewFoodLog[];
}

// One meal of today: what is in it, or what you usually have.
export function MealCard({ slot, time, logs, saved, recent }: Props) {
  const log = useLogFoods();
  const label = SLOT_LABEL[slot];
  const totals = totalsOf(logs);
  const options = [
    ...saved.map((m) => ({ key: m.id, name: m.name, foods: m.foods })),
    ...recent.map((f) => ({ key: f.label, name: f.label, foods: [f] })),
  ].slice(0, MAX_OPTIONS);

  const add = (foods: NewFoodLog[]) =>
    log.mutate({ slot, foods }, { onSuccess: success, onError: (e) => Alert.alert("Couldn't log it", e.message) });

  return (
    <Panel style={styles.card}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}, ${logs.length ? `${totals.kcal} calories, ${totals.protein} grams of protein` : 'nothing logged yet'}`}
        accessibilityHint="Opens this meal"
        onPress={() => router.push(mealHref(slot))}
        style={({ pressed }) => [styles.header, pressed && styles.pressed]}
      >
        <View style={styles.flex}>
          <View style={styles.titleRow}>
            <Text style={styles.title}>{label}</Text>
            {time ? <Text style={styles.time}>{time}</Text> : null}
          </View>
          <Text style={styles.detail} numberOfLines={2}>
            {logs.length ? logs.map((l) => l.label).join(' + ') : 'Nothing logged yet'}
          </Text>
        </View>
        {logs.length ? (
          <View style={styles.numbers}>
            <Text style={styles.kcal}>{totals.kcal.toLocaleString()} kcal</Text>
            <Text style={styles.protein}>{totals.protein} g protein</Text>
          </View>
        ) : null}
        <Ionicons name="chevron-forward" size={18} color={functional.textFaint} />
      </Pressable>

      <View style={styles.options}>
        {logs.length === 0
          ? options.map((o) => (
              <Pressable
                key={o.key}
                accessibilityRole="button"
                accessibilityLabel={`Log ${o.name} for ${label.toLowerCase()}`}
                disabled={log.isPending}
                onPress={() => add(o.foods)}
                style={({ pressed }) => [styles.option, pressed && styles.pressed]}
              >
                <Ionicons name="add" size={16} color={accent.emberBright} />
                <Text style={styles.optionText} numberOfLines={1}>
                  {o.name}
                </Text>
              </Pressable>
            ))
          : null}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Find a food for ${label.toLowerCase()}`}
          onPress={() => router.push({ pathname: '/meals/foods', params: { slot } })}
          style={({ pressed }) => [styles.option, styles.find, pressed && styles.pressed]}
        >
          <Ionicons name="search" size={16} color={functional.text} />
          <Text style={styles.optionText}>Add food</Text>
        </Pressable>
      </View>
    </Panel>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, gap: 2 },
  card: { gap: spacing.md },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 48 },
  pressed: { opacity: 0.6 },
  titleRow: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.sm },
  title: { color: functional.text, fontSize: 18, fontWeight: '800' },
  time: { color: functional.textDim, fontSize: 14, fontWeight: '600', fontVariant: ['tabular-nums'] },
  detail: { color: functional.textDim, fontSize: 14, lineHeight: 19 },
  numbers: { alignItems: 'flex-end' },
  kcal: { color: functional.text, fontSize: 16, fontWeight: '800', fontVariant: ['tabular-nums'] },
  protein: { color: functional.textDim, fontSize: 13, fontVariant: ['tabular-nums'] },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    minHeight: 44,
    maxWidth: '100%',
    paddingLeft: spacing.md,
    paddingRight: spacing.lg,
    borderRadius: radius.pill,
    backgroundColor: accent.emberWash,
    borderWidth: 1,
    borderColor: accent.emberLine,
  },
  find: { backgroundColor: functional.raised, borderColor: functional.border },
  optionText: { flexShrink: 1, color: functional.text, fontSize: 15, fontWeight: '600' },
});

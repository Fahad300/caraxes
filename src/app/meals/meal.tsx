import { Ionicons } from '@expo/vector-icons';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Button } from '../../components/Button';
import { FoodLogSheet } from '../../components/meals/FoodLogSheet';
import { Macros } from '../../components/meals/Macros';
import { OptionRow } from '../../components/meals/OptionRow';
import { QuickAdd } from '../../components/meals/QuickAdd';
import { PrimaryButton } from '../../components/onboarding/PrimaryButton';
import { Panel } from '../../components/Panel';
import { SectionTitle } from '../../components/SectionTitle';
import { TextField } from '../../components/TextField';
import { todayKey, useFoodLogs } from '../../lib/data';
import { useDeleteSavedMeal, useLogFoods, useRecentFoods, useRepeats, useSavedMeals, useSaveMeal, type NewFoodLog } from '../../lib/foods';
import { success } from '../../lib/haptics';
import { useTimeToLog } from '../../lib/useTimeToLog';
import {
  asSlot,
  foodCount,
  SLOT_LABEL,
  SLOT_MANY,
  SLOT_ONE,
  slotAt,
  slotOfItem,
  slotOfLog,
  totalsOf,
  type FoodLog,
  type MealSlot,
} from '../../lib/meals';
import { accent, functional, spacing } from '../../lib/theme';
import { minuteOfDay } from '../../lib/time';
import { FLAME_ROOM } from '../../lib/trainer/flame';
import { useChangePlanDay, useTodayPlan } from '../../lib/usePlan';

const amountOf = (l: Pick<FoodLog, 'quantity_g' | 'kcal' | 'protein_g'>) =>
  [l.quantity_g ? `${l.quantity_g} g` : null, l.kcal !== null ? `${l.kcal} kcal` : null, `${l.protein_g} g protein`]
    .filter(Boolean)
    .join(', ');

// One meal today: what is in it, your usual options, and a way to find more.
export default function MealScreen() {
  const params = useLocalSearchParams<{ slot?: string; item?: string }>();
  const slot = asSlot(params.slot) ?? slotAt(minuteOfDay(new Date()));
  const name = SLOT_LABEL[slot];

  const logs = (useFoodLogs(todayKey()).data ?? []).filter((l) => slotOfLog(l) === slot);
  const saved = (useSavedMeals().data ?? []).filter((m) => m.slot === slot);
  const repeats = useRepeats(slot) ?? [];
  const timed = useTimeToLog();
  const recent = useRecentFoods()?.[slot] ?? [];
  const log = useLogFoods();
  const deleteSaved = useDeleteSavedMeal();
  const [open, setOpen] = useState<FoodLog | null>(null);
  const [typing, setTyping] = useState(false);

  const totals = totalsOf(logs);

  const add = (foods: NewFoodLog[], how: string) =>
    log.mutate(
      { slot, foods },
      {
        onSuccess: () => {
          success();
          timed(how);
        },
        onError: (e) => Alert.alert("Couldn't log it", e.message),
      }
    );

  function confirmDelete(id: string, title: string) {
    Alert.alert('Delete this option?', `"${title}" leaves your saved ${SLOT_MANY[slot]}. Days you logged it stay as they are.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => deleteSaved.mutate(id) },
    ]);
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
    >
      <Stack.Screen options={{ title: name }} />

      {logs.length > 0 ? (
        <Panel style={styles.block}>
          <Macros
            kcal={totals.kcal}
            carbs={totals.carbs}
            fat={totals.fat}
            protein={totals.protein}
          />
          <View>
            {logs.map((l) => (
              <Pressable
                key={l.id}
                accessibilityRole="button"
                accessibilityLabel={`${l.label}, ${amountOf(l)}`}
                accessibilityHint="Change the amount, move it or remove it"
                onPress={() => setOpen(l)}
                style={({ pressed }) => [styles.food, pressed && styles.pressed]}
              >
                <View style={styles.flex}>
                  <Text style={styles.foodName} numberOfLines={1}>
                    {l.label}
                  </Text>
                  <Text style={styles.foodDetail}>{amountOf(l)}</Text>
                </View>
                <Ionicons name="create-outline" size={18} color={functional.textFaint} />
              </Pressable>
            ))}
          </View>
        </Panel>
      ) : null}

      {logs.length === 0 && repeats.length > 0 ? (
        <Panel>
          <SectionTitle>Same again?</SectionTitle>
          {repeats.map(({ kind, foods }) => {
            const t = totalsOf(foods);
            const title = kind === 'yesterday' ? `Yesterday’s ${SLOT_ONE[slot]}` : `Your usual ${SLOT_ONE[slot]}`;
            const names = foods.map((f) => f.label.split(',')[0]).join(', ');
            return (
              <OptionRow
                key={kind}
                title={title}
                detail={`${names}. ${t.kcal} kcal, ${t.protein} g protein`}
                addLabel={`Log ${title.toLowerCase()}`}
                disabled={log.isPending}
                onAdd={() => add(foods, 'repeat')}
              />
            );
          })}
        </Panel>
      ) : null}

      <PrimaryButton
        label={logs.length ? 'Add more food' : 'Add food'}
        onPress={() => router.push({ pathname: '/meals/foods', params: { slot } })}
      />

      <RoutineNote slot={slot} item={params.item} eaten={logs.length > 0} />

      {logs.length > 0 ? <SaveMeal key={logs.map((l) => l.id).join()} slot={slot} logs={logs} /> : null}

      {saved.length > 0 ? (
        <Panel>
          <SectionTitle>{`Your saved ${SLOT_MANY[slot]}`}</SectionTitle>
          {saved.map((m) => {
            const t = totalsOf(m.foods);
            return (
              <OptionRow
                key={m.id}
                title={m.name}
                detail={`${foodCount(t.count)}, ${t.kcal} kcal, ${t.protein} g protein`}
                addLabel={`Log ${m.name}`}
                disabled={log.isPending}
                onAdd={() => add(m.foods, 'saved')}
                onDelete={() => confirmDelete(m.id, m.name)}
              />
            );
          })}
        </Panel>
      ) : null}

      {recent.length > 0 ? (
        <Panel>
          <SectionTitle>{`Eaten for ${slot === 'snacks' ? 'a snack' : SLOT_ONE[slot]} before`}</SectionTitle>
          {recent.map((f) => (
            <OptionRow
              key={f.label}
              title={f.label}
              detail={amountOf(f)}
              addLabel={`Log ${f.label}`}
              disabled={log.isPending}
              onAdd={() => add([f], 'recent')}
            />
          ))}
        </Panel>
      ) : null}

      {typing ? (
        <Panel style={styles.block}>
          <SectionTitle>Only the numbers</SectionTitle>
          <QuickAdd slot={slot} onDone={() => setTyping(false)} />
        </Panel>
      ) : (
        <Button label="Type in calories and protein" variant="secondary" onPress={() => setTyping(true)} />
      )}

      {open ? <FoodLogSheet log={open} onClose={() => setOpen(null)} /> : null}
    </ScrollView>
  );
}

// Says what this meal does to your routine, and lets you tick it without food.
function RoutineNote({ slot, item, eaten }: { slot: MealSlot; item?: string; eaten: boolean }) {
  const { day, entries } = useTodayPlan();
  const change = useChangePlanDay();
  const planned = entries.filter((e) => e.item.kind === 'meal' && slotOfItem(e.item) === slot);
  const entry = planned.find((e) => e.item.id === item) ?? planned.find((e) => e.status !== 'done') ?? planned[0];
  if (!entry) return null;

  const done = entry.status === 'done';
  const title = entry.item.title;
  if (eaten || done) {
    return (
      <View style={styles.note}>
        <Ionicons name={done ? 'checkmark-circle' : 'ellipse-outline'} size={20} color={done ? accent.ember : functional.textFaint} />
        <Text style={styles.noteText}>
          {!done
            ? `${title} is still open in your routine.`
            : entry.food
              ? `${title} is done in your routine.`
              : `${title} is done in your routine, with no food logged.`}
        </Text>
      </View>
    );
  }
  return (
    <Button
      label="Mark done without logging food"
      variant="secondary"
      loading={change.isPending}
      onPress={() =>
        change.mutate(
          { item_id: entry.item.id, day, status: 'done' },
          {
            onSuccess: () => {
              success();
              router.back();
            },
            onError: (e) => Alert.alert("Couldn't save", e.message),
          }
        )
      }
    />
  );
}

// Keeps what you just logged as an option for other days.
function SaveMeal({ slot, logs }: { slot: MealSlot; logs: FoodLog[] }) {
  const [naming, setNaming] = useState(false);
  const [name, setName] = useState(() => logs.slice(0, 3).map((l) => l.label.split(',')[0]).join(' + '));
  const save = useSaveMeal();

  if (save.isSuccess) {
    return (
      <View style={styles.note}>
        <Ionicons name="bookmark" size={18} color={accent.ember} />
        <Text style={styles.noteText}>Saved. Next time it is one tap away.</Text>
      </View>
    );
  }
  if (!naming) {
    return <Button label={`Save as one of your ${SLOT_MANY[slot]}`} variant="secondary" onPress={() => setNaming(true)} />;
  }
  const submit = () =>
    save.mutate(
      { slot, name: name.trim() || SLOT_LABEL[slot], foods: logs },
      { onSuccess: success, onError: (e) => Alert.alert("Couldn't save", e.message) }
    );
  return (
    <Panel style={styles.block}>
      <TextField label={`Name this ${SLOT_ONE[slot]}`} value={name} onChangeText={setName} returnKeyType="done" onSubmitEditing={submit} />
      <Button label="Save it" icon="save" onPress={submit} loading={save.isPending} />
    </Panel>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: { flex: 1, backgroundColor: functional.background },
  content: { padding: spacing.lg, paddingBottom: FLAME_ROOM + spacing.xxl, gap: spacing.lg },
  block: { gap: spacing.md },
  pressed: { opacity: 0.6 },
  food: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 58,
    borderTopWidth: 1,
    borderTopColor: functional.border,
  },
  foodName: { color: functional.text, fontSize: 16, fontWeight: '600' },
  foodDetail: { color: functional.textDim, fontSize: 14, fontVariant: ['tabular-nums'] },
  note: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.xs },
  noteText: { flex: 1, color: functional.textDim, fontSize: 15 },
});

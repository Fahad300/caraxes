import { Ionicons } from '@expo/vector-icons';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '../../components/Button';
import { AmountPicker } from '../../components/meals/AmountPicker';
import { Macros } from '../../components/meals/Macros';
import { PrimaryButton } from '../../components/onboarding/PrimaryButton';
import { Segments } from '../../components/Segments';
import { todayKey, useFoodLogs } from '../../lib/data';
import { logOf, useFoods, useLogFoods } from '../../lib/foods';
import { FOOD_GROUPS, GROUP_LABEL, nutrients, searchFoods, type Food, type FoodGroup } from '../../lib/foodSearch';
import { success } from '../../lib/haptics';
import { count } from '../../lib/measures';
import { asSlot, foodCount, SLOT_LABEL, slotAt, slotOfLog, totalsOf } from '../../lib/meals';
import { accent, dangerText, functional, radius, spacing } from '../../lib/theme';
import { minuteOfDay } from '../../lib/time';
import { useTimeToLog } from '../../lib/useTimeToLog';

const GROUPS = [{ value: 'all', label: 'All' }, ...FOOD_GROUPS.map((g) => ({ value: g, label: GROUP_LABEL[g] }))] as const;

const startGrams = (food: Food) => food.serving_g ?? 100;

function detailOf(food: Food): string {
  const grams = startGrams(food);
  const n = nutrients(food, grams);
  const serving = food.serving_g ? (food.serving_label ?? '1 serving') : '100 g';
  return [serving, n.kcal === null ? null : `${n.kcal} kcal`, `${n.protein} g protein`].filter(Boolean).join(', ');
}

// Find a food by name or by group, set how much, and it goes into the meal. The
// screen stays open, because a meal is rarely one food.
export default function FoodsScreen() {
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ slot?: string; picked?: string }>();
  const slot = asSlot(params.slot) ?? slotAt(minuteOfDay(new Date()));
  const meal = SLOT_LABEL[slot].toLowerCase();

  const { foods, isPending, error } = useFoods();
  const logs = (useFoodLogs(todayKey()).data ?? []).filter((l) => slotOfLog(l) === slot);
  const totals = totalsOf(logs);

  const [query, setQuery] = useState('');
  const [group, setGroup] = useState<FoodGroup | 'all'>('all');
  const [openId, setOpenId] = useState<string | null>(null);

  // A food you just made comes back here opened, ready to log.
  const [seen, setSeen] = useState<string | undefined>(undefined);
  if (params.picked !== seen) {
    setSeen(params.picked);
    setOpenId(params.picked ?? null);
    setQuery('');
    setGroup('all');
  }

  const list = useMemo(() => {
    const found = searchFoods(foods, query, group);
    const picked = found.findIndex((f) => f.id === seen);
    return picked > 0 ? [found[picked], ...found.slice(0, picked), ...found.slice(picked + 1)] : found;
  }, [foods, query, group, seen]);

  const timed = useTimeToLog();

  // Only that a search found nothing, never what was typed.
  const foundNothing = !isPending && query.trim().length > 2 && list.length === 0;
  useEffect(() => {
    if (!foundNothing) return;
    const timer = setTimeout(() => count('food-search:nothing'), 1500);
    return () => clearTimeout(timer);
  }, [foundNothing]);

  const newFood = () => router.push({ pathname: '/meals/food', params: { slot, name: query.trim() } });

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
    >
      <Stack.Screen options={{ title: `Add to ${meal}` }} />
      <View style={styles.top}>
        <View style={styles.search}>
          <Ionicons name="search" size={20} color={functional.textDim} />
          <TextInput
            value={query}
            onChangeText={(t) => {
              setQuery(t);
              setOpenId(null);
            }}
            placeholder="Search foods"
            placeholderTextColor={functional.textFaint}
            selectionColor={accent.ember}
            accessibilityLabel="Search foods"
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="search"
            style={styles.input}
          />
          {query ? (
            <Pressable accessibilityRole="button" accessibilityLabel="Clear search" onPress={() => setQuery('')} style={styles.clear}>
              <Ionicons name="close-circle" size={20} color={functional.textFaint} />
            </Pressable>
          ) : null}
        </View>
        <Segments options={GROUPS} value={group} onChange={setGroup} />
      </View>

      <FlatList
        style={styles.flex}
        data={list}
        keyExtractor={(f) => f.id}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={styles.list}
        ListHeaderComponent={
          <Pressable accessibilityRole="button" onPress={newFood} style={({ pressed }) => [styles.create, pressed && styles.pressed]}>
            <Ionicons name="add-circle-outline" size={22} color={accent.emberBright} />
            <Text style={styles.createText} numberOfLines={1}>
              {query.trim() ? `Create "${query.trim()}"` : 'Create a new food'}
            </Text>
          </Pressable>
        }
        ListEmptyComponent={
          isPending ? (
            <ActivityIndicator color={functional.text} style={styles.message} />
          ) : (
            <Text style={[styles.message, error && styles.error]}>
              {error?.message ?? `No food matches${group === 'all' ? '' : ` in ${GROUP_LABEL[group].toLowerCase()}`}. Create it above and it stays in your list.`}
            </Text>
          )
        }
        renderItem={({ item }) => (
          <FoodRow
            food={item}
            open={openId === item.id}
            onToggle={() => setOpenId(openId === item.id ? null : item.id)}
            onEdit={() => router.push({ pathname: '/meals/food', params: { slot, id: item.id } })}
          >
            <LogFood food={item} slot={slot} onLogged={() => {
                timed('search');
                setOpenId(null);
              }} />
          </FoodRow>
        )}
      />

      {logs.length > 0 ? (
        <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, spacing.md) }]}>
          <View style={styles.flex}>
            <Text style={styles.barTitle}>{SLOT_LABEL[slot]}</Text>
            <Text style={styles.barDetail} accessibilityLiveRegion="polite">
              {foodCount(totals.count)}, {totals.kcal.toLocaleString()} kcal
            </Text>
          </View>
          <View style={styles.barButton}>
            <PrimaryButton label="Done" onPress={() => router.back()} />
          </View>
        </View>
      ) : null}
    </KeyboardAvoidingView>
  );
}

interface RowProps {
  food: Food;
  open: boolean;
  onToggle: () => void;
  onEdit: () => void;
  children: React.ReactNode;
}

function FoodRow({ food, open, onToggle, onEdit, children }: RowProps) {
  const tags = [food.own ? 'Yours' : null, food.group ? GROUP_LABEL[food.group] : 'no group'].filter(Boolean).join(', ');
  return (
    <View style={[styles.card, open && styles.cardOpen]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${food.name}, ${detailOf(food)}, ${tags}`}
        accessibilityState={{ expanded: open }}
        onPress={onToggle}
        style={styles.cardHeader}
      >
        <View style={styles.flex}>
          <Text style={styles.name}>{food.name}</Text>
          <Text style={styles.meta}>{detailOf(food)}</Text>
        </View>
        <Text style={styles.tag}>{tags}</Text>
        <Ionicons name={open ? 'chevron-up' : 'add'} size={20} color={accent.emberBright} />
      </Pressable>
      {open ? (
        <View style={styles.cardBody}>
          {children}
          {food.estimate ? <Text style={styles.hint}>These are average numbers. Yours may differ.</Text> : null}
          {food.own ? (
            <Pressable accessibilityRole="button" onPress={onEdit} style={styles.edit}>
              <Text style={styles.editText}>Edit this food</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

function LogFood({ food, slot, onLogged }: { food: Food; slot: ReturnType<typeof slotAt>; onLogged: () => void }) {
  const [grams, setGrams] = useState<number | null>(startGrams(food));
  const log = useLogFoods();
  const n = grams === null ? { kcal: null, carbs: null, fat: null, protein: null } : nutrients(food, grams);
  return (
    <>
      <AmountPicker
        serving={food.serving_g ? { label: food.serving_label ?? '1 serving', grams: food.serving_g } : null}
        initialGrams={startGrams(food)}
        onChange={setGrams}
      />
      <Macros {...n} />
      <Button
        label={`Add to ${SLOT_LABEL[slot].toLowerCase()}`}
        disabled={grams === null}
        loading={log.isPending}
        onPress={() => {
          if (grams === null) return;
          log.mutate(
            { slot, foods: [logOf(food, grams)] },
            {
              onSuccess: () => {
                success();
                onLogged();
              },
              onError: (e) => Alert.alert("Couldn't log it", e.message),
            }
          );
        }}
      />
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: { flex: 1, backgroundColor: functional.background },
  top: { paddingHorizontal: spacing.lg, paddingVertical: spacing.sm, gap: spacing.md },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 50,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: functional.border,
    backgroundColor: functional.elevated,
    paddingLeft: spacing.md,
  },
  input: { flex: 1, minHeight: 48, color: functional.text, fontSize: 16 },
  clear: { width: 44, height: 48, alignItems: 'center', justifyContent: 'center' },
  list: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xxl * 2, gap: spacing.sm },
  create: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 48 },
  createText: { flex: 1, color: accent.emberBright, fontSize: 16, fontWeight: '700' },
  pressed: { opacity: 0.6 },
  card: {
    backgroundColor: functional.elevated,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: functional.border,
    paddingHorizontal: spacing.lg,
  },
  cardOpen: { backgroundColor: accent.emberWash, borderColor: accent.emberLine },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 62, paddingVertical: spacing.sm },
  cardBody: { gap: spacing.lg, paddingBottom: spacing.lg },
  name: { color: functional.text, fontSize: 16, fontWeight: '700' },
  meta: { color: functional.textDim, fontSize: 14, fontVariant: ['tabular-nums'] },
  tag: { color: functional.textFaint, fontSize: 13, fontWeight: '600' },
  hint: { color: functional.textDim, fontSize: 14 },
  edit: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  editText: { color: accent.emberBright, fontSize: 15, fontWeight: '600' },
  message: { color: functional.textDim, fontSize: 15, textAlign: 'center', marginTop: spacing.xl },
  error: { color: dangerText },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: functional.border,
    backgroundColor: functional.elevated,
  },
  barTitle: { color: functional.text, fontSize: 16, fontWeight: '800' },
  barDetail: { color: functional.textDim, fontSize: 14, fontVariant: ['tabular-nums'] },
  barButton: { width: 140 },
});

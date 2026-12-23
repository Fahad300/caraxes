import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { Button } from '../../components/Button';
import { TextField } from '../../components/TextField';
import { foodNutrients, useCreateFood, useFoods, useLogFood, type Food } from '../../lib/foods';
import { accent, dangerText, functional, radius, spacing } from '../../lib/theme';
import { FLAME_ROOM } from '../../lib/trainer/flame';

function useDebounced<T>(value: T, ms: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), ms);
    return () => clearTimeout(timer);
  }, [value, ms]);
  return debounced;
}

const parsePositive = (raw: string): number | null => {
  const n = parseFloat(raw.replace(',', '.'));
  return Number.isFinite(n) && n > 0 ? n : null;
};

const parseNonNegative = (raw: string): number | null => {
  const n = parseFloat(raw.replace(',', '.'));
  return Number.isFinite(n) && n >= 0 ? n : null;
};

export default function FoodsScreen() {
  const [query, setQuery] = useState('');
  const foods = useFoods(useDebounced(query, 250));
  const logFood = useLogFood();
  const createFood = useCreateFood();

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [gramsInput, setGramsInput] = useState('');
  const [showCreate, setShowCreate] = useState(false);

  const [name, setName] = useState('');
  const [protein, setProtein] = useState('');
  const [kcal, setKcal] = useState('');
  const [servingG, setServingG] = useState('');
  const [servingLabel, setServingLabel] = useState('');

  function select(food: Food) {
    if (selectedId === food.id) {
      setSelectedId(null);
      return;
    }
    setSelectedId(food.id);
    setGramsInput(String(food.serving_g ?? 100));
  }

  function log(food: Food) {
    const grams = parsePositive(gramsInput);
    if (grams === null) {
      Alert.alert('Enter an amount', 'Quantity in grams must be greater than zero.');
      return;
    }
    logFood.mutate(
      { food, grams },
      {
        onSuccess: () => router.back(),
        onError: (e) => Alert.alert("Couldn't log food", e.message),
      }
    );
  }

  function saveFood() {
    const proteinPer100g = parseNonNegative(protein);
    if (!name.trim() || proteinPer100g === null) {
      Alert.alert('Missing details', 'A name and protein per 100 g are required.');
      return;
    }
    createFood.mutate(
      {
        name,
        proteinPer100g,
        kcalPer100g: parseNonNegative(kcal),
        servingG: parsePositive(servingG),
        servingLabel: servingLabel.trim() || null,
      },
      {
        onSuccess: (food) => {
          setShowCreate(false);
          setName('');
          setProtein('');
          setKcal('');
          setServingG('');
          setServingLabel('');
          setQuery('');
          select(food);
        },
        onError: (e) => Alert.alert("Couldn't create food", e.message),
      }
    );
  }

  const list = foods.data ?? [];

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
    >
      <View style={styles.searchWrap}>
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Search your foods"
          placeholderTextColor={functional.textFaint}
          accessibilityLabel="Search foods"
          autoCapitalize="none"
          autoCorrect={false}
          style={styles.search}
        />
        <Button
          label={showCreate ? 'Cancel' : 'New food'}
          variant="secondary"
          onPress={() => setShowCreate((v) => !v)}
        />
      </View>

      {showCreate && (
        <View style={styles.createForm}>
          <TextField label="Name" value={name} onChangeText={setName} placeholder="e.g. Chicken breast, cooked" />
          <TextField
            label="Protein per 100 g"
            value={protein}
            onChangeText={setProtein}
            keyboardType="decimal-pad"
            placeholder="e.g. 31"
          />
          <TextField
            label="Calories per 100 g (optional)"
            value={kcal}
            onChangeText={setKcal}
            keyboardType="decimal-pad"
            placeholder="e.g. 165"
          />
          <View style={styles.row}>
            <View style={styles.half}>
              <TextField
                label="Serving (g)"
                value={servingG}
                onChangeText={setServingG}
                keyboardType="decimal-pad"
                placeholder="optional"
              />
            </View>
            <View style={styles.half}>
              <TextField
                label="Serving name"
                value={servingLabel}
                onChangeText={setServingLabel}
                placeholder="e.g. 1 scoop"
              />
            </View>
          </View>
          <Button label="Save food" icon="save" onPress={saveFood} loading={createFood.isPending} />
        </View>
      )}

      <FlatList
        data={list}
        keyExtractor={(f) => f.id}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          foods.isPending ? (
            <ActivityIndicator color={functional.text} style={styles.spinner} />
          ) : foods.isError ? (
            <Text style={styles.error}>{foods.error.message}</Text>
          ) : (
            <Text style={styles.hint}>
              {query.trim().length >= 2
                ? 'No matches. Tap "New food" to add it.'
                : 'No foods yet. Tap "New food" to add your first one.'}
            </Text>
          )
        }
        renderItem={({ item }) => {
          const selected = selectedId === item.id;
          const grams = parsePositive(gramsInput);
          const preview = grams === null ? null : foodNutrients(item, grams);
          return (
            <View style={[styles.card, selected && styles.cardSelected]}>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded: selected }}
                onPress={() => select(item)}
                style={styles.cardHeader}
              >
                <View style={styles.cardText}>
                  <Text style={styles.name}>{item.name}</Text>
                  <Text style={styles.meta}>
                    {item.protein_g_per_100g} g protein per 100 g
                    {item.kcal_per_100g !== null ? `, ${item.kcal_per_100g} kcal` : ''}
                  </Text>
                </View>
              </Pressable>

              {selected && (
                <View style={styles.logRow}>
                  <TextInput
                    value={gramsInput}
                    onChangeText={setGramsInput}
                    keyboardType="decimal-pad"
                    accessibilityLabel="Amount in grams"
                    style={styles.gramsInput}
                  />
                  <Text style={styles.unit}>g</Text>
                  <Text style={styles.preview}>
                    {preview ? `${preview.proteinG} g protein` : 'Enter an amount'}
                  </Text>
                  <View style={styles.logButton}>
                    <Button label="Log" onPress={() => log(item)} loading={logFood.isPending} />
                  </View>
                </View>
              )}
            </View>
          );
        }}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: functional.background },
  searchWrap: { padding: spacing.md, gap: spacing.sm },
  search: {
    minHeight: 48,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: functional.border,
    backgroundColor: functional.elevated,
    paddingHorizontal: spacing.lg,
    color: functional.text,
    fontSize: 16,
  },
  createForm: { paddingHorizontal: spacing.md, paddingBottom: spacing.md, gap: spacing.md },
  row: { flexDirection: 'row', gap: spacing.md },
  half: { flex: 1 },
  list: { padding: spacing.md, paddingBottom: FLAME_ROOM + spacing.xxl, gap: spacing.sm },
  card: { backgroundColor: functional.elevated, borderRadius: radius.lg, borderWidth: 1, borderColor: functional.border, padding: spacing.md, gap: spacing.md },
  cardSelected: { backgroundColor: accent.emberWash, borderColor: accent.emberLine },
  cardHeader: { minHeight: 44, justifyContent: 'center' },
  cardText: { gap: 2 },
  name: { color: functional.text, fontSize: 16, fontWeight: '700' },
  meta: { color: functional.textDim, fontSize: 14 },
  logRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  gramsInput: {
    width: 80,
    minHeight: 48,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: functional.border,
    backgroundColor: functional.background,
    color: functional.text,
    paddingHorizontal: spacing.md,
    fontSize: 16,
    fontVariant: ['tabular-nums'],
  },
  unit: { color: functional.textDim },
  preview: { flex: 1, color: functional.text, fontWeight: '700', fontVariant: ['tabular-nums'] },
  logButton: { width: 96 },
  hint: { color: functional.textDim, textAlign: 'center', marginTop: spacing.xl },
  error: { color: dangerText, textAlign: 'center', marginTop: spacing.xl },
  spinner: { marginTop: spacing.xl },
});

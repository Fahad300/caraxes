import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Chip } from '../../components/Chip';
import { PrimaryButton } from '../../components/onboarding/PrimaryButton';
import { Segments } from '../../components/Segments';
import { TextField } from '../../components/TextField';
import { useDeleteFood, useFoods, useSaveFood } from '../../lib/foods';
import { FOOD_GROUPS, GROUP_LABEL, groupFor, kcalFrom, type Food, type FoodGroup } from '../../lib/foodSearch';
import { success } from '../../lib/haptics';
import { parseNumber } from '../../lib/onboarding';
import { dangerText, functional, spacing } from '../../lib/theme';

const BASIS = [
  { value: '100', label: 'Per 100 g' },
  { value: 'serving', label: 'Per serving' },
] as const;

const textOf = (n: number | null | undefined) => (n === null || n === undefined ? '' : String(n));

// Makes a food of your own, or changes one.
export default function FoodScreen() {
  const { id, name, slot } = useLocalSearchParams<{ id?: string; name?: string; slot?: string }>();
  const { foods, isPending } = useFoods();
  const food = id ? foods.find((f) => f.id === id && f.own) : undefined;
  if (id && isPending) return null;
  return <Form key={food?.id ?? 'new'} food={food} name={name} slot={slot} />;
}

function Form({ food, name: typed, slot }: { food?: Food; name?: string; slot?: string }) {
  const [name, setName] = useState(food?.name ?? typed ?? '');
  const [servingLabel, setServingLabel] = useState(food?.serving_label ?? '');
  const [servingG, setServingG] = useState(textOf(food?.serving_g));
  const [basis, setBasis] = useState<'100' | 'serving'>('100');
  const [kcal, setKcal] = useState(textOf(food?.kcal));
  const [carbs, setCarbs] = useState(textOf(food?.carbs));
  const [fat, setFat] = useState(textOf(food?.fat));
  const [protein, setProtein] = useState(textOf(food?.protein));
  const [chosen, setChosen] = useState<FoodGroup | null>(food?.group ?? null);
  const [error, setError] = useState<string | null>(null);
  const save = useSaveFood();
  const remove = useDeleteFood();

  const amounts = { protein: parseNumber(protein), carbs: parseNumber(carbs), fat: parseNumber(fat) };
  const worked = kcalFrom(amounts);
  const energy = parseNumber(kcal) ?? worked;
  // Follows the numbers until you pick one yourself.
  const group = chosen ?? groupFor({ ...amounts, protein: amounts.protein ?? 0, kcal: energy });

  function submit() {
    const grams = parseNumber(servingG);
    if (!name.trim()) return setError('Give the food a name.');
    if (servingG.trim() && (grams === null || grams <= 0 || grams > 5000)) return setError('A serving should be between 1 and 5,000 grams.');
    if (basis === 'serving' && grams === null) return setError('Enter how many grams a serving is.');
    if (amounts.protein === null) return setError('Enter the protein, or 0 if it has none.');
    if (group === null) return setError('Pick a group: carbs, fat or protein.');

    const scale = basis === 'serving' && grams !== null ? 100 / grams : 1;
    const per100 = (n: number | null) => (n === null ? null : Math.round(n * scale * 100) / 100);
    const values = [per100(amounts.protein), per100(amounts.carbs), per100(amounts.fat)];
    const total = values.reduce<number>((sum, n) => sum + (n ?? 0), 0);
    if (values.some((n) => n !== null && n < 0) || total > 101) {
      return setError('Carbs, fat and protein can’t add up to more than the food weighs.');
    }
    const per100Kcal = per100(energy);
    if (per100Kcal !== null && (per100Kcal < 0 || per100Kcal > 910)) return setError('No food has more than 900 calories in 100 g. Check the calories.');

    setError(null);
    save.mutate(
      {
        id: food?.id,
        name,
        group,
        serving_g: grams,
        serving_label: grams === null ? null : servingLabel.trim() || null,
        kcal: per100Kcal,
        protein: values[0] ?? 0,
        carbs: values[1],
        fat: values[2],
      },
      {
        onSuccess: (saved) => {
          success();
          router.dismissTo({ pathname: '/meals/foods', params: { slot, picked: saved } });
        },
        onError: (e) => setError(e.message),
      }
    );
  }

  function confirmRemove(foodId: string) {
    Alert.alert('Delete this food?', 'It leaves your list. Days you logged it stay as they are.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => remove.mutate(foodId, { onSuccess: () => router.back(), onError: (e) => Alert.alert("Couldn't delete", e.message) }),
      },
    ]);
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
    >
      <Stack.Screen options={{ title: food ? 'Edit food' : 'New food' }} />
      <TextField label="Name" value={name} onChangeText={setName} placeholder="e.g. Mum's chicken karahi" />

      <View style={styles.row}>
        <View style={styles.half}>
          <TextField label="One serving is (optional)" value={servingLabel} onChangeText={setServingLabel} placeholder="e.g. 1 bowl" />
        </View>
        <View style={styles.half}>
          <TextField label="It weighs (g)" value={servingG} onChangeText={setServingG} keyboardType="decimal-pad" placeholder="e.g. 200" />
        </View>
      </View>

      <View style={styles.field}>
        <Text style={styles.label}>The numbers below are</Text>
        <Segments options={BASIS} value={basis} onChange={setBasis} />
      </View>

      <View style={styles.row}>
        <View style={styles.half}>
          <TextField label="Carbs (g)" value={carbs} onChangeText={setCarbs} keyboardType="decimal-pad" placeholder="e.g. 12" />
        </View>
        <View style={styles.half}>
          <TextField label="Fat (g)" value={fat} onChangeText={setFat} keyboardType="decimal-pad" placeholder="e.g. 8" />
        </View>
      </View>
      <View style={styles.row}>
        <View style={styles.half}>
          <TextField label="Protein (g)" value={protein} onChangeText={setProtein} keyboardType="decimal-pad" placeholder="e.g. 18" />
        </View>
        <View style={styles.half}>
          <TextField
            label="Calories"
            value={kcal}
            onChangeText={setKcal}
            keyboardType="decimal-pad"
            placeholder={worked === null ? 'e.g. 190' : `${worked}, worked out`}
          />
        </View>
      </View>

      <View style={styles.field}>
        <Text style={styles.label}>Which group is it in?</Text>
        <View style={styles.chips} accessibilityRole="radiogroup">
          {FOOD_GROUPS.map((g) => (
            <Chip key={g} label={GROUP_LABEL[g]} selected={g === group} onPress={() => setChosen(g)} />
          ))}
        </View>
      </View>

      {error ? (
        <Text style={styles.error} accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}
      <PrimaryButton label={food ? 'Save changes' : 'Save food'} onPress={submit} loading={save.isPending} />
      {food ? (
        <Pressable accessibilityRole="button" onPress={() => confirmRemove(food.id)} style={styles.remove}>
          <Text style={styles.removeText}>Delete food</Text>
        </Pressable>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: functional.background },
  content: { padding: spacing.lg, paddingBottom: spacing.xxl * 2, gap: spacing.lg },
  row: { flexDirection: 'row', gap: spacing.md },
  half: { flex: 1 },
  field: { gap: spacing.sm },
  label: { color: functional.textDim, fontSize: 13, fontWeight: '600' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  error: { color: dangerText, fontSize: 15 },
  remove: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  removeText: { color: dangerText, fontSize: 15, fontWeight: '600' },
});

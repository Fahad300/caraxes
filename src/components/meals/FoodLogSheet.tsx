import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Alert, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useRemoveFoodLog } from '../../lib/data';
import { useChangeFoodLog, useFoods } from '../../lib/foods';
import { success } from '../../lib/haptics';
import { MEAL_SLOTS, SLOT_LABEL, slotOfLog, type FoodLog } from '../../lib/meals';
import { dangerText, functional, radius, spacing } from '../../lib/theme';
import { Chip } from '../Chip';
import { Display } from '../Display';
import { PrimaryButton } from '../onboarding/PrimaryButton';
import { AmountPicker } from './AmountPicker';
import { Macros } from './Macros';

interface Props {
  log: FoodLog;
  onClose: () => void;
}

// Changes a food you logged: how much, which meal, or takes it out.
export function FoodLogSheet({ log, onClose }: Props) {
  const insets = useSafeAreaInsets();
  const { foods, isPending } = useFoods();
  const food = foods.find((f) => f.id === log.food_id);
  const [grams, setGrams] = useState(log.quantity_g);
  const [slot, setSlot] = useState(slotOfLog(log));
  const change = useChangeFoodLog();
  const remove = useRemoveFoodLog();

  const by = grams !== null && log.quantity_g ? grams / log.quantity_g : 1;
  const scaled = (n: number | null) => (n === null ? null : n * by);
  const done = {
    onSuccess: () => {
      success();
      onClose();
    },
    onError: (e: Error) => Alert.alert("Couldn't save", e.message),
  };

  return (
    <Modal visible animationType="slide" onRequestClose={onClose} presentationStyle="pageSheet">
      <View style={[styles.screen, { paddingTop: Platform.OS === 'ios' ? spacing.lg : insets.top + spacing.md }]}>
        <View style={styles.header}>
          <Display size={22} style={styles.flex} accessibilityRole="header">
            {log.label}
          </Display>
          <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} style={styles.close}>
            <Ionicons name="close" size={22} color={functional.text} />
          </Pressable>
        </View>
        <ScrollView
          contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xxl }]}
          keyboardShouldPersistTaps="handled"
          automaticallyAdjustKeyboardInsets
        >
          <Macros kcal={scaled(log.kcal)} carbs={scaled(log.carbs_g)} fat={scaled(log.fat_g)} protein={scaled(log.protein_g)} />
          {log.quantity_g && !isPending ? (
            <AmountPicker
              serving={food?.serving_g ? { label: food.serving_label ?? '1 serving', grams: food.serving_g } : null}
              initialGrams={log.quantity_g}
              onChange={setGrams}
            />
          ) : null}
          <View style={styles.field}>
            <Text style={styles.label}>Which meal?</Text>
            <View style={styles.chips} accessibilityRole="radiogroup">
              {MEAL_SLOTS.map((s) => (
                <Chip key={s} label={SLOT_LABEL[s]} selected={s === slot} onPress={() => setSlot(s)} />
              ))}
            </View>
          </View>
          <PrimaryButton
            label="Save"
            disabled={log.quantity_g !== null && grams === null}
            loading={change.isPending}
            onPress={() => change.mutate({ log, slot, grams }, done)}
          />
          <Pressable
            accessibilityRole="button"
            disabled={remove.isPending}
            onPress={() => remove.mutate(log.id, done)}
            style={styles.remove}
          >
            <Text style={styles.removeText}>Remove it from today</Text>
          </Pressable>
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  screen: { flex: 1, backgroundColor: functional.background },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.lg, paddingBottom: spacing.md },
  close: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
    backgroundColor: functional.raised,
  },
  content: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm, gap: spacing.xl },
  field: { gap: spacing.sm },
  label: { color: functional.textDim, fontSize: 13, fontWeight: '600' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  remove: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  removeText: { color: dangerText, fontSize: 15, fontWeight: '600' },
});

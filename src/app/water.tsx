import { useState } from 'react';
import { Alert, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '../components/Button';
import { ProgressBar } from '../components/ProgressBar';
import { TextField } from '../components/TextField';
import { todayKey, useAddWater, useRemoveWater, useWaterLogs } from '../lib/data';
import { parseNumber } from '../lib/onboarding';
import { useProfile } from '../lib/profile';
import { dangerText, functional, radius, spacing } from '../lib/theme';
import { clockTime } from '../lib/time';

const QUICK_ADD_ML = [250, 500, 750];
const DEFAULT_TARGET_ML = 3000;
const CUSTOM_RANGE = [50, 3000] as const;

const litres = (ml: number) => (ml / 1000).toFixed(2).replace(/\.?0+$/, '') || '0';

export default function WaterScreen() {
  const logs = useWaterLogs(todayKey()).data ?? [];
  const targetMl = useProfile().data?.water_target_ml ?? DEFAULT_TARGET_ML;
  const add = useAddWater();
  const remove = useRemoveWater();

  const [custom, setCustom] = useState('');
  const [error, setError] = useState<string | null>(null);

  const totalMl = logs.reduce((sum, l) => sum + l.amount_ml, 0);
  const remaining = Math.max(0, targetMl - totalMl);
  const latest = logs[0];

  function addAmount(ml: number, onDone?: () => void) {
    setError(null);
    add.mutate(ml, {
      onSuccess: onDone,
      onError: (e) => setError(e.message),
    });
  }

  function addCustom() {
    const ml = parseNumber(custom);
    if (ml === null || ml < CUSTOM_RANGE[0] || ml > CUSTOM_RANGE[1]) {
      setError(`Enter an amount between ${CUSTOM_RANGE[0]} and ${CUSTOM_RANGE[1]} ml.`);
      return;
    }
    addAmount(Math.round(ml), () => setCustom(''));
  }

  function confirmRemove(id: string, ml: number) {
    Alert.alert('Remove this entry?', `${ml} ml will be removed from today.`, [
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
        ListHeaderComponent={
          <View style={styles.header}>
            <View style={styles.summary}>
              <Text style={styles.total}>
                {litres(totalMl)} <Text style={styles.totalOf}>/ {litres(targetMl)} L</Text>
              </Text>
              <Text style={styles.remaining}>
                {remaining > 0 ? `${litres(remaining)} L to go` : 'Target reached'}
              </Text>
            </View>

            <ProgressBar fraction={targetMl > 0 ? totalMl / targetMl : 0} />

            <View style={styles.quick}>
              {QUICK_ADD_ML.map((ml) => (
                <Pressable
                  key={ml}
                  accessibilityRole="button"
                  accessibilityLabel={`Add ${ml} millilitres`}
                  disabled={add.isPending}
                  onPress={() => addAmount(ml)}
                  style={({ pressed }) => [styles.quickButton, pressed && styles.pressed]}
                >
                  <Text style={styles.quickText}>+{ml} ml</Text>
                </Pressable>
              ))}
            </View>

            <View style={styles.custom}>
              <View style={styles.customField}>
                <TextField
                  label="Other amount (ml)"
                  value={custom}
                  onChangeText={(text) => {
                    setCustom(text);
                    setError(null);
                  }}
                  placeholder="e.g. 330"
                  keyboardType="number-pad"
                  returnKeyType="done"
                  onSubmitEditing={addCustom}
                />
              </View>
              <View style={styles.customButton}>
                <Button label="Add" onPress={addCustom} loading={add.isPending} />
              </View>
            </View>

            {error ? (
              <Text style={styles.error} accessibilityLiveRegion="polite">
                {error}
              </Text>
            ) : null}

            <View style={styles.historyHeader}>
              <Text style={styles.historyTitle}>Today</Text>
              {latest ? (
                <Pressable
                  accessibilityRole="button"
                  disabled={remove.isPending}
                  onPress={() =>
                    remove.mutate(latest.id, { onError: (e) => Alert.alert("Couldn't undo", e.message) })
                  }
                  hitSlop={8}
                >
                  <Text style={styles.undo}>Undo last</Text>
                </Pressable>
              ) : null}
            </View>
          </View>
        }
        ListEmptyComponent={<Text style={styles.empty}>Nothing logged today yet.</Text>}
        renderItem={({ item }) => (
          <Pressable
            accessibilityRole="button"
            accessibilityHint="Opens remove for this entry"
            onPress={() => confirmRemove(item.id, item.amount_ml)}
            style={styles.entry}
          >
            <Text style={styles.entryTime}>{clockTime(item.logged_at)}</Text>
            <Text style={styles.entryAmount}>{item.amount_ml} ml</Text>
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
  summary: { alignItems: 'center', gap: 2 },
  total: { color: functional.text, fontSize: 44, fontWeight: '800', fontVariant: ['tabular-nums'] },
  totalOf: { color: functional.textDim, fontSize: 20, fontWeight: '600' },
  remaining: { color: functional.textDim },
  quick: { flexDirection: 'row', gap: spacing.sm },
  quickButton: {
    flex: 1,
    minHeight: 56,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.xl,
    backgroundColor: functional.elevated,
    borderWidth: 1,
    borderColor: functional.border,
  },
  quickText: { color: functional.text, fontSize: 16, fontWeight: '700' },
  pressed: { opacity: 0.7 },
  custom: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.md },
  customField: { flex: 1 },
  customButton: { width: 96 },
  error: { color: dangerText, fontSize: 14 },
  historyHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  historyTitle: { color: functional.text, fontSize: 16, fontWeight: '800' },
  undo: { color: functional.textDim, fontSize: 14, fontWeight: '600', textDecorationLine: 'underline' },
  empty: { color: functional.textDim, textAlign: 'center', marginTop: spacing.lg },
  entry: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    minHeight: 48,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    backgroundColor: functional.elevated,
  },
  entryTime: { color: functional.textDim, fontSize: 14, fontVariant: ['tabular-nums'] },
  entryAmount: { color: functional.text, fontSize: 15, fontWeight: '700', fontVariant: ['tabular-nums'] },
});

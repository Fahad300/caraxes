import { useState } from 'react';
import { Alert, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '../components/Button';
import { EmptyState } from '../components/EmptyState';
import { EntryRow } from '../components/EntryRow';
import { ProgressRing } from '../components/ProgressRing';
import { SectionTitle } from '../components/SectionTitle';
import { TextField } from '../components/TextField';
import { todayKey, useAddWater, useRemoveWater, useWaterLogs } from '../lib/data';
import { success } from '../lib/haptics';
import { parseNumber } from '../lib/onboarding';
import { useProfile } from '../lib/profile';
import { accent, dangerText, functional, radius, spacing } from '../lib/theme';
import { FLAME_ROOM } from '../lib/trainer/flame';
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

  function addAmount(ml: number, onDone?: () => void) {
    setError(null);
    add.mutate(ml, {
      onSuccess: () => {
        success();
        onDone?.();
      },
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

  function removeEntry(id: string) {
    remove.mutate(id, { onError: (e) => Alert.alert("Couldn't remove", e.message) });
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
          <View style={styles.ring}>
            <ProgressRing
              size={210}
              strokeWidth={14}
              fraction={targetMl > 0 ? totalMl / targetMl : 0}
              value={`${litres(totalMl)} L`}
              label={`of ${litres(targetMl)} L`}
            />
            <Text style={styles.remaining}>{remaining > 0 ? `${litres(remaining)} L to go` : 'Target reached'}</Text>
          </View>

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
                <Text style={styles.quickText}>+{ml}</Text>
                <Text style={styles.quickUnit}>ml</Text>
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
            <Button label="Add" variant="secondary" onPress={addCustom} />
          </View>

          {error ? (
            <Text style={styles.error} accessibilityLiveRegion="polite">
              {error}
            </Text>
          ) : null}

          {logs.length > 0 ? <SectionTitle>Today</SectionTitle> : null}
        </View>
      }
      ListEmptyComponent={
        <EmptyState icon="water-outline" title="Nothing logged today" subtitle="Tap an amount above for your first glass." />
      }
      renderItem={({ item }) => (
        <EntryRow
          title={`${item.amount_ml} ml`}
          value={clockTime(item.logged_at)}
          deleteLabel={`Remove ${item.amount_ml} millilitres`}
          onDelete={() => removeEntry(item.id)}
        />
      )}
    />
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: functional.background },
  list: { padding: spacing.lg, paddingBottom: FLAME_ROOM + spacing.xxl, gap: spacing.sm },
  header: { gap: spacing.xl, marginBottom: spacing.xs },
  ring: { alignItems: 'center', gap: spacing.md },
  remaining: { color: functional.textDim, fontSize: 16, fontWeight: '600' },
  quick: { flexDirection: 'row', gap: spacing.sm },
  quickButton: {
    flex: 1,
    minHeight: 68,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.lg,
    backgroundColor: accent.emberWash,
    borderWidth: 1,
    borderColor: accent.emberLine,
  },
  quickText: { color: functional.text, fontSize: 21, fontWeight: '800', fontVariant: ['tabular-nums'] },
  quickUnit: { color: functional.textDim, fontSize: 13, fontWeight: '600' },
  pressed: { opacity: 0.6 },
  custom: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.md },
  customField: { flex: 1 },
  error: { color: dangerText, fontSize: 15 },
});

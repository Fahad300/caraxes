import { useState } from 'react';
import { Alert, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '../components/Button';
import { TextField } from '../components/TextField';
import {
  todayKey,
  useAddSupplement,
  useArchiveSupplement,
  useSupplementLogs,
  useSupplements,
  useToggleSupplement,
} from '../lib/data';
import {
  VITAMIN_D_RETEST_WINDOW_WEEKS_HIGH,
  VITAMIN_D_RETEST_WINDOW_WEEKS_LOW,
  VITAMIN_D_TEST_DATE,
} from '../lib/supplements';
import { dangerText, functional, radius, spacing } from '../lib/theme';

const MS_PER_WEEK = 1000 * 60 * 60 * 24 * 7;
const weeksSince = (date: string) => (Date.now() - new Date(date).getTime()) / MS_PER_WEEK;

export default function SupplementsScreen() {
  const dateKey = todayKey();
  const supplements = useSupplements().data ?? [];
  const taken = useSupplementLogs(dateKey).data ?? new Set<string>();
  const toggle = useToggleSupplement();
  const addSupplement = useAddSupplement();
  const archive = useArchiveSupplement();

  const [name, setName] = useState('');
  const [dose, setDose] = useState('');
  const [timing, setTiming] = useState('');
  const [error, setError] = useState<string | null>(null);

  const takenCount = supplements.filter((s) => taken.has(s.id)).length;

  // Vitamin D retest reminder (tested deficient ~July 2026; standard correction
  // window is 8-12 weeks). Only relevant while a vitamin D supplement is on the list.
  const hasVitaminD = supplements.some((s) => /vitamin d|d3/i.test(s.name));
  const weeks = weeksSince(VITAMIN_D_TEST_DATE);
  const retestDue = hasVitaminD && weeks >= VITAMIN_D_RETEST_WINDOW_WEEKS_LOW;
  const retestOverdue = weeks >= VITAMIN_D_RETEST_WINDOW_WEEKS_HIGH;

  function add() {
    if (!name.trim()) {
      setError('Give the supplement a name.');
      return;
    }
    setError(null);
    addSupplement.mutate(
      {
        name,
        dose: dose.trim() || null,
        timing: timing.trim() || null,
        sortOrder: Math.max(0, ...supplements.map((s) => s.sort_order ?? 0)) + 1,
      },
      {
        onSuccess: () => {
          setName('');
          setDose('');
          setTiming('');
        },
        onError: (e) => setError(e.message),
      }
    );
  }

  function confirmRemove(id: string, label: string) {
    Alert.alert('Remove supplement?', `${label} will leave your list. Past history is kept.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: () => archive.mutate(id, { onError: (e) => Alert.alert("Couldn't remove", e.message) }),
      },
    ]);
  }

  return (
    <View style={styles.container}>
      <FlatList
        data={supplements}
        keyExtractor={(s) => s.id}
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={
          <View style={styles.header}>
            <Text style={styles.count}>
              {takenCount}/{supplements.length} <Text style={styles.countLabel}>taken today</Text>
            </Text>

            {retestDue ? (
              <View style={[styles.reminder, retestOverdue && styles.reminderOverdue]}>
                <Text style={styles.reminderText}>
                  {retestOverdue
                    ? `Vitamin D retest overdue (${weeks.toFixed(0)} weeks since the last test)`
                    : `Vitamin D retest window open (${weeks.toFixed(0)} weeks since the last test)`}
                </Text>
              </View>
            ) : null}
          </View>
        }
        ListEmptyComponent={<Text style={styles.empty}>No supplements on your list. Add one below.</Text>}
        renderItem={({ item }) => {
          const isTaken = taken.has(item.id);
          return (
            <Pressable
              accessibilityRole="checkbox"
              accessibilityState={{ checked: isTaken }}
              accessibilityHint="Press and hold to remove from your list"
              disabled={toggle.isPending}
              onPress={() =>
                toggle.mutate(
                  { supplementId: item.id, taken: isTaken, dateKey },
                  { onError: (e) => Alert.alert("Couldn't update", e.message) }
                )
              }
              onLongPress={() => confirmRemove(item.id, item.name)}
              style={({ pressed }) => [styles.row, pressed && styles.pressed]}
            >
              <View style={[styles.checkbox, isTaken && styles.checkboxChecked]}>
                {isTaken ? <Text style={styles.checkmark}>✓</Text> : null}
              </View>
              <View style={styles.rowText}>
                <Text style={styles.name}>{item.name}</Text>
                <Text style={styles.meta}>{[item.dose, item.timing].filter(Boolean).join(' - ') || ' '}</Text>
              </View>
            </Pressable>
          );
        }}
        ListFooterComponent={
          <View style={styles.footer}>
            <Text style={styles.hint}>Press and hold a supplement to remove it.</Text>
            <Text style={styles.sectionTitle}>Add a supplement</Text>
            <TextField
              label="Name"
              value={name}
              onChangeText={(t) => {
                setName(t);
                setError(null);
              }}
              placeholder="e.g. Zinc"
            />
            <View style={styles.formRow}>
              <View style={styles.half}>
                <TextField label="Dose (optional)" value={dose} onChangeText={setDose} placeholder="e.g. 15 mg" />
              </View>
              <View style={styles.half}>
                <TextField
                  label="When (optional)"
                  value={timing}
                  onChangeText={setTiming}
                  placeholder="e.g. Daily"
                />
              </View>
            </View>
            {error ? (
              <Text style={styles.error} accessibilityLiveRegion="polite">
                {error}
              </Text>
            ) : null}
            <Button label="Add" variant="secondary" onPress={add} loading={addSupplement.isPending} />
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: functional.background },
  list: { padding: spacing.lg, gap: spacing.sm },
  header: { gap: spacing.md, marginBottom: spacing.sm },
  count: { color: functional.text, fontSize: 36, fontWeight: '800', fontVariant: ['tabular-nums'] },
  countLabel: { color: functional.textDim, fontSize: 16, fontWeight: '600' },
  reminder: {
    padding: spacing.md,
    borderRadius: radius.md,
    borderLeftWidth: 4,
    borderLeftColor: '#D97706',
    backgroundColor: functional.elevated,
  },
  reminderOverdue: { borderLeftColor: '#DC2626' },
  reminderText: { color: functional.text, fontWeight: '600', fontSize: 14, lineHeight: 20 },
  empty: { color: functional.textDim, textAlign: 'center', marginTop: spacing.lg },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 60,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: functional.elevated,
  },
  pressed: { opacity: 0.8 },
  checkbox: {
    width: 26,
    height: 26,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: functional.textFaint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxChecked: { backgroundColor: functional.text, borderColor: functional.text },
  checkmark: { color: functional.background, fontWeight: '800' },
  rowText: { flex: 1, gap: 2 },
  name: { color: functional.text, fontSize: 15, fontWeight: '700' },
  meta: { color: functional.textDim, fontSize: 12 },
  footer: { gap: spacing.md, marginTop: spacing.xl },
  hint: { color: functional.textFaint, fontSize: 12, textAlign: 'center' },
  sectionTitle: { color: functional.text, fontSize: 16, fontWeight: '800' },
  formRow: { flexDirection: 'row', gap: spacing.md },
  half: { flex: 1 },
  error: { color: dangerText, fontSize: 14 },
});

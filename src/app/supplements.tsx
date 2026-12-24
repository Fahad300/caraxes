import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Alert, FlatList, Pressable, StyleSheet, Switch, Text, View } from 'react-native';

import { Button } from '../components/Button';
import { Callout } from '../components/Callout';
import { EmptyState } from '../components/EmptyState';
import { ProgressBar } from '../components/ProgressBar';
import { SectionTitle } from '../components/SectionTitle';
import { TextField } from '../components/TextField';
import {
  todayKey,
  useAddSupplement,
  useArchiveSupplement,
  useRemindAfter,
  useSupplementLogs,
  useSupplements,
  useToggleSupplement,
} from '../lib/data';
import { tap } from '../lib/haptics';
import {
  VITAMIN_D_RETEST_WINDOW_WEEKS_HIGH,
  VITAMIN_D_RETEST_WINDOW_WEEKS_LOW,
  VITAMIN_D_TEST_DATE,
} from '../lib/supplements';
import { accent, dangerText, functional, radius, spacing } from '../lib/theme';
import { FLAME_ROOM } from '../lib/trainer/flame';

const MS_PER_WEEK = 1000 * 60 * 60 * 24 * 7;
const weeksSince = (date: string) => (Date.now() - new Date(date).getTime()) / MS_PER_WEEK;

export default function SupplementsScreen() {
  const dateKey = todayKey();
  const supplements = useSupplements().data ?? [];
  const taken = useSupplementLogs(dateKey).data ?? new Set<string>();
  const toggle = useToggleSupplement();
  const addSupplement = useAddSupplement();
  const archive = useArchiveSupplement();
  const remindAfter = useRemindAfter();

  // Day to day this is a checklist; adding and removing stay out of the way.
  const [editing, setEditing] = useState(false);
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
    <FlatList
      style={styles.container}
      data={supplements}
      keyExtractor={(s) => s.id}
      contentContainerStyle={styles.list}
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
      ListHeaderComponent={
        <View style={styles.header}>
          <Text style={styles.count}>
            {takenCount}
            <Text style={styles.countLabel}> of {supplements.length} taken today</Text>
          </Text>
          <ProgressBar
            fraction={supplements.length > 0 ? takenCount / supplements.length : 0}
            label="Supplements taken today"
          />
          {retestDue ? (
            <Callout icon="medical-outline">
              {`Your vitamin D retest is ${retestOverdue ? 'overdue' : 'due'}. It has been ${weeks.toFixed(0)} weeks since your last test.`}
            </Callout>
          ) : null}
        </View>
      }
      ListEmptyComponent={
        <EmptyState icon="medkit-outline" title="Nothing on your list" subtitle="Add what you take and tick it off each day." />
      }
      renderItem={({ item }) => {
        const isTaken = taken.has(item.id);
        const detail = [item.dose, item.timing, item.remind_after && !editing ? `reminder after ${item.remind_after}` : null].filter(Boolean).join(', ');
        return (
          <View style={[styles.card, isTaken && !editing && styles.rowTaken]}>
            <View style={styles.row}>
              <Pressable
                accessibilityRole="checkbox"
                accessibilityState={{ checked: isTaken }}
                accessibilityLabel={detail ? `${item.name}, ${detail}` : item.name}
                disabled={editing || toggle.isPending}
                onPress={() => {
                  tap();
                  toggle.mutate(
                    { supplementId: item.id, taken: isTaken, dateKey },
                    { onError: (e) => Alert.alert("Couldn't update", e.message) }
                  );
                }}
                style={({ pressed }) => [styles.rowMain, pressed && styles.pressed]}
              >
                {editing ? null : (
                  <View style={[styles.check, isTaken && styles.checkOn]}>
                    {isTaken ? <Ionicons name="checkmark" size={18} color={accent.onEmber} /> : null}
                  </View>
                )}
                <View style={styles.rowText}>
                  <Text style={styles.name}>{item.name}</Text>
                  {detail ? <Text style={styles.meta}>{detail}</Text> : null}
                </View>
              </Pressable>
              {editing ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Remove ${item.name}`}
                  onPress={() => confirmRemove(item.id, item.name)}
                  style={styles.remove}
                >
                  <Ionicons name="trash-outline" size={20} color={dangerText} />
                </Pressable>
              ) : null}
            </View>
            {editing ? (
              <View style={styles.remind}>
                <Text style={styles.remindText}>Remind me after dinner</Text>
                <Switch
                  accessibilityLabel={`Remind me of ${item.name} after dinner`}
                  value={item.remind_after === 'dinner'}
                  onValueChange={(on) =>
                    remindAfter.mutate(
                      { id: item.id, meal: on ? 'dinner' : null },
                      { onError: (e) => Alert.alert("Couldn't save", e.message) }
                    )
                  }
                  trackColor={{ true: accent.ember, false: functional.border }}
                  thumbColor={functional.text}
                />
              </View>
            ) : null}
          </View>
        );
      }}
      ListFooterComponent={
        editing || supplements.length === 0 ? (
          <View style={styles.footer}>
            <SectionTitle>Add a supplement</SectionTitle>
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
                <TextField label="When (optional)" value={timing} onChangeText={setTiming} placeholder="e.g. Daily" />
              </View>
            </View>
            {error ? (
              <Text style={styles.error} accessibilityLiveRegion="polite">
                {error}
              </Text>
            ) : null}
            <Button label="Add supplement" onPress={add} loading={addSupplement.isPending} />
            {supplements.length > 0 ? (
              <Button label="Done editing" variant="secondary" onPress={() => setEditing(false)} />
            ) : null}
          </View>
        ) : (
          <Pressable accessibilityRole="button" onPress={() => setEditing(true)} style={styles.edit}>
            <Text style={styles.editText}>Edit list</Text>
          </Pressable>
        )
      }
    />
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: functional.background },
  list: { padding: spacing.lg, paddingBottom: FLAME_ROOM + spacing.xxl, gap: spacing.sm },
  header: { gap: spacing.md, marginBottom: spacing.sm },
  count: { color: functional.text, fontSize: 40, fontWeight: '800', letterSpacing: -0.5, fontVariant: ['tabular-nums'] },
  countLabel: { color: functional.textDim, fontSize: 17, fontWeight: '600', letterSpacing: 0 },
  row: { flexDirection: 'row', alignItems: 'center' },
  remind: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 52,
    marginHorizontal: spacing.md,
    borderTopWidth: 1,
    borderTopColor: functional.border,
  },
  remindText: { color: functional.textDim, fontSize: 15, fontWeight: '600' },
  card: {
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: functional.border,
    backgroundColor: functional.elevated,
  },
  rowTaken: { backgroundColor: accent.emberWash, borderColor: accent.emberLine },
  rowMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 68, padding: spacing.md },
  pressed: { opacity: 0.6 },
  check: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 1.5,
    borderColor: '#4A4A5C',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkOn: { backgroundColor: accent.ember, borderColor: accent.ember },
  rowText: { flex: 1, gap: 2 },
  name: { color: functional.text, fontSize: 16, fontWeight: '700' },
  meta: { color: functional.textDim, fontSize: 14 },
  remove: { width: 52, height: 52, alignItems: 'center', justifyContent: 'center' },
  edit: { minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  editText: { color: accent.emberBright, fontSize: 16, fontWeight: '700' },
  footer: { gap: spacing.md, marginTop: spacing.xl },
  formRow: { flexDirection: 'row', gap: spacing.md },
  half: { flex: 1 },
  error: { color: dangerText, fontSize: 15 },
});

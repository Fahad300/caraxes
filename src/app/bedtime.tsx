import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Button } from '../components/Button';
import { Chip } from '../components/Chip';
import { EmptyState } from '../components/EmptyState';
import { ProgressBar } from '../components/ProgressBar';
import { SectionTitle } from '../components/SectionTitle';
import { TextField } from '../components/TextField';
import { WeekdayPicker } from '../components/WeekdayPicker';
import { bedtimeItemsOn, isTicked, shortName, supplementOf, type BedtimeItem } from '../lib/bedtime';
import { useSupplementLogsSince, useSupplements, useToggleSupplement } from '../lib/data';
import { success, tap } from '../lib/haptics';
import { eveningOf } from '../lib/plan';
import { accent, dangerText, functional, radius, spacing } from '../lib/theme';
import { FLAME_ROOM } from '../lib/trainer/flame';
import { useAddBedtimeItem, useBedtime, useBedtimeDays, useFinishBedtime, useRemoveBedtimeItem, useTickBedtime } from '../lib/useBedtime';
import { useNow } from '../lib/usePlan';

const showError = (e: Error) => Alert.alert("Couldn't save", e.message);

// Tonight's list. Past midnight it is still the evening before.
export default function BedtimeScreen() {
  const { day, weekday } = eveningOf(useNow());
  const bedtime = useBedtime(day).data;
  const supplements = useSupplements().data;
  const taken = useSupplementLogsSince(day).data;
  const tick = useTickBedtime();
  const toggleSupplement = useToggleSupplement();
  const finish = useFinishBedtime();
  const [editing, setEditing] = useState(false);

  if (!bedtime || !supplements || !taken) return <View style={styles.screen} />;
  const { items, logs } = bedtime;
  const tonight = bedtimeItemsOn(items, weekday);
  const ticked = (item: BedtimeItem) => isTicked(item, day, { logs, supplements, taken });
  const left = tonight.filter((item) => !ticked(item));
  const done = tonight.length - left.length;

  function finishList() {
    const ofSupplements = left.filter((i) => supplementOf(i, supplements ?? []));
    finish.mutate(
      {
        day,
        items: left.filter((i) => !ofSupplements.includes(i)).map((i) => i.id),
        supplements: ofSupplements.map((i) => i.supplement_id as string),
      },
      { onSuccess: success, onError: showError }
    );
  }

  function toggle(item: BedtimeItem) {
    const was = ticked(item);
    if (!was && done === tonight.length - 1) success();
    else tap();
    const supplement = supplementOf(item, supplements ?? []);
    if (supplement) toggleSupplement.mutate({ supplementId: supplement.id, taken: was, dateKey: day }, { onError: showError });
    else tick.mutate({ id: item.id, day, done: !was }, { onError: showError });
  }

  function open(item: BedtimeItem) {
    if (item.opens !== 'flame') return toggle(item);
    // Reading the report is what ticks it.
    if (!ticked(item)) toggle(item);
    router.push({ pathname: '/trainer', params: { day } });
  }

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
    >
      {editing ? (
        <EditList items={items} supplements={supplements} onDone={() => setEditing(false)} />
      ) : (
        <>
          {tonight.length > 0 ? (
            <View style={styles.header}>
              <Text style={styles.count}>
                {done}
                <Text style={styles.countLabel}> of {tonight.length} done tonight</Text>
              </Text>
              <ProgressBar fraction={done / tonight.length} label="Bedtime list done tonight" />
            </View>
          ) : (
            <EmptyState icon="bed-outline" title="Nothing for tonight" subtitle="Add what you want to do before bed, and on which days." />
          )}
          {tonight.map((item) => {
            const on = ticked(item);
            const supplement = supplementOf(item, supplements);
            const detail =
              item.opens === 'flame'
                ? 'Your score and review of the day'
                : supplement
                  ? [shortName(supplement.name), supplement.dose].filter((t) => t && t !== item.title).join(', ')
                  : null;
            return (
              <View key={item.id} style={[styles.row, on && styles.rowOn]}>
                <Pressable
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: on }}
                  accessibilityLabel={`${item.title} done`}
                  disabled={tick.isPending || toggleSupplement.isPending}
                  onPress={() => toggle(item)}
                  style={styles.checkArea}
                >
                  <View style={[styles.check, on && styles.checkOn]}>
                    {on ? <Ionicons name="checkmark" size={18} color={accent.onEmber} /> : null}
                  </View>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityHint={item.opens === 'flame' ? 'Opens the report' : undefined}
                  disabled={tick.isPending || toggleSupplement.isPending}
                  onPress={() => open(item)}
                  style={({ pressed }) => [styles.rowMain, pressed && styles.pressed]}
                >
                  <View style={styles.flex}>
                    <Text style={styles.name}>{item.title}</Text>
                    {detail ? <Text style={styles.meta}>{detail}</Text> : null}
                  </View>
                  {item.opens === 'flame' ? <Ionicons name="chevron-forward" size={18} color={functional.textFaint} /> : null}
                </Pressable>
              </View>
            );
          })}
          {left.length > 1 ? (
            <Button label={done ? `Finish the other ${left.length}` : 'Finish the list'} variant="secondary" loading={finish.isPending} onPress={finishList} />
          ) : null}
          <Pressable accessibilityRole="button" onPress={() => setEditing(true)} style={styles.edit}>
            <Text style={styles.editText}>Edit list</Text>
          </Pressable>
        </>
      )}
    </ScrollView>
  );
}

interface EditProps {
  items: BedtimeItem[];
  supplements: { id: string; name: string }[];
  onDone: () => void;
}

function EditList({ items, supplements, onDone }: EditProps) {
  const [name, setName] = useState('');
  const add = useAddBedtimeItem();
  const setDays = useBedtimeDays();
  const remove = useRemoveBedtimeItem();
  const unused = supplements.filter((s) => !items.some((i) => i.supplement_id === s.id));

  const addItem = (item: Pick<BedtimeItem, 'title'> & Partial<BedtimeItem>, onSuccess?: () => void) =>
    add.mutate(
      { opens: null, supplement_id: null, weekdays: null, sort_order: Math.max(0, ...items.map((i) => i.sort_order)) + 1, ...item },
      { onSuccess, onError: showError }
    );

  function changeDays(item: BedtimeItem, weekdays: number[] | null) {
    // An item on no day at all would only be lost from sight.
    if (weekdays?.length === 0) return;
    setDays.mutate({ id: item.id, weekdays }, { onError: showError });
  }

  function confirmRemove(item: BedtimeItem) {
    Alert.alert(`Remove ${item.title}?`, 'It leaves this list for good.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: () => remove.mutate(item.id, { onError: showError }) },
    ]);
  }

  return (
    <>
      {items.map((item) => (
        <View key={item.id} style={styles.editRow}>
          <View style={styles.editTitle}>
            <Text style={[styles.name, styles.flex]}>{item.title}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${item.title}`} onPress={() => confirmRemove(item)} style={styles.remove}>
              <Ionicons name="trash-outline" size={20} color={dangerText} />
            </Pressable>
          </View>
          <WeekdayPicker value={item.weekdays} onChange={(weekdays) => changeDays(item, weekdays)} />
        </View>
      ))}
      <View style={styles.footer}>
        <SectionTitle>Add to the list</SectionTitle>
        <TextField label="Name" value={name} onChangeText={setName} placeholder="e.g. Brush teeth" returnKeyType="done" />
        <Button
          label="Add"
          disabled={!name.trim()}
          loading={add.isPending}
          onPress={() => addItem({ title: name.trim() }, () => setName(''))}
        />
        {unused.length > 0 || !items.some((i) => i.opens === 'flame') ? (
          <View style={styles.chips}>
            {items.some((i) => i.opens === 'flame') ? null : (
              <Chip label="The Flame’s report" selected={false} onPress={() => addItem({ title: 'The Flame’s report', opens: 'flame' })} />
            )}
            {unused.map((s) => (
              <Chip
                key={s.id}
                label={shortName(s.name)}
                selected={false}
                onPress={() => addItem({ title: shortName(s.name), supplement_id: s.id })}
              />
            ))}
          </View>
        ) : null}
        <Button label="Done editing" variant="secondary" onPress={onDone} />
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  screen: { flex: 1, backgroundColor: functional.background },
  content: { padding: spacing.lg, paddingBottom: FLAME_ROOM + spacing.xxl, gap: spacing.sm },
  header: { gap: spacing.md, marginBottom: spacing.sm },
  count: { color: functional.text, fontSize: 40, fontWeight: '800', letterSpacing: -0.5, fontVariant: ['tabular-nums'] },
  countLabel: { color: functional.textDim, fontSize: 17, fontWeight: '600', letterSpacing: 0 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 68,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: functional.border,
    backgroundColor: functional.elevated,
  },
  rowOn: { backgroundColor: accent.emberWash, borderColor: accent.emberLine },
  checkArea: { width: 58, minHeight: 68, alignItems: 'center', justifyContent: 'center' },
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
  rowMain: { flex: 1, flexDirection: 'row', alignItems: 'center', minHeight: 68, paddingRight: spacing.md, paddingVertical: spacing.md },
  pressed: { opacity: 0.6 },
  name: { color: functional.text, fontSize: 16, fontWeight: '700' },
  meta: { color: functional.textDim, fontSize: 14, marginTop: 2 },
  edit: { minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  editText: { color: accent.emberBright, fontSize: 16, fontWeight: '700' },
  editRow: {
    gap: spacing.xs,
    padding: spacing.md,
    paddingTop: spacing.xs,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: functional.border,
    backgroundColor: functional.elevated,
  },
  editTitle: { flexDirection: 'row', alignItems: 'center' },
  remove: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  footer: { gap: spacing.md, marginTop: spacing.xl },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});

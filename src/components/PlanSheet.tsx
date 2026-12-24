import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Modal, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { success } from '../lib/haptics';
import { PLAN_KINDS, pushBack, type PlanEntry, type PlanItem, type PlanKind } from '../lib/plan';
import { planHref } from '../lib/reminders';
import { WEEKDAY_LONG, WEEKDAY_SHORT } from '../lib/routine';
import { accent, dangerText, functional, radius, spacing } from '../lib/theme';
import { formatTime } from '../lib/time';
import { useChangePlanDay, useDeletePlanItem, useSavePlanItem } from '../lib/usePlan';
import { Button } from './Button';
import { Chip } from './Chip';
import { Display } from './Display';
import { PrimaryButton } from './onboarding/PrimaryButton';
import { TextField } from './TextField';
import { TimePicker } from './TimePicker';

const KIND_LABEL: Record<PlanKind, string> = {
  meal: 'Meal',
  workout: 'Workout',
  water: 'Water',
  supplements: 'Supplements',
  weight: 'Weigh-in',
  sleep: 'Sleep',
  other: 'Something else',
};

const OPEN_LABEL: Record<PlanKind, string> = {
  meal: 'Log the food',
  workout: 'See the workout',
  water: 'Log water',
  supplements: 'Tick off supplements',
  weight: 'Log your weight',
  sleep: 'Log your sleep',
  other: '',
};

const LATER = [
  { by: 15, label: '+15 min' },
  { by: 30, label: '+30 min' },
  { by: 60, label: '+1 hour' },
];

const EVERY_DAY = [1, 2, 3, 4, 5, 6, 7];

interface Props {
  entry: PlanEntry | null; // null adds a new activity
  day: string;
  onClose: () => void;
}

// Moves an activity, today or for good, and edits everything else about it.
export function PlanSheet({ entry, day, onClose }: Props) {
  const insets = useSafeAreaInsets();
  const [editing, setEditing] = useState(entry === null);
  return (
    <Modal visible animationType="slide" onRequestClose={onClose} presentationStyle="pageSheet">
      <View style={[styles.screen, { paddingTop: Platform.OS === 'ios' ? spacing.lg : insets.top + spacing.md }]}>
        <View style={styles.header}>
          <Display size={22} style={styles.flex} accessibilityRole="header">
            {entry === null ? 'New activity' : entry.item.title}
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
          {entry && !editing ? (
            <Move entry={entry} day={day} onEdit={() => setEditing(true)} onClose={onClose} />
          ) : (
            <Edit item={entry?.item ?? null} onClose={onClose} />
          )}
        </ScrollView>
      </View>
    </Modal>
  );
}

const showError = (e: Error) => Alert.alert("Couldn't save", e.message);

function Move({ entry, day, onEdit, onClose }: { entry: PlanEntry; day: string; onEdit: () => void; onClose: () => void }) {
  const { item, status } = entry;
  const [minute, setMinute] = useState(entry.minute);
  const change = useChangePlanDay();
  const save = useSavePlanItem();
  const href = planHref(item);
  const changed = minute !== entry.minute;

  const saved = { onSuccess: () => { success(); onClose(); }, onError: showError };

  async function saveAlways() {
    try {
      await save.mutateAsync({ ...item, minute });
      // Today follows the new usual time instead of an earlier one-off.
      await change.mutateAsync({ item_id: item.id, day, minute: null });
      success();
      onClose();
    } catch (e) {
      showError(e as Error);
    }
  }

  return (
    <>
      <TimePicker value={minute} onChange={setMinute} />
      <View style={styles.later}>
        {LATER.map(({ by, label }) => (
          <Pressable
            key={by}
            accessibilityRole="button"
            onPress={() => setMinute((m) => pushBack(m, by))}
            style={({ pressed }) => [styles.laterButton, pressed && styles.pressed]}
          >
            <Text style={styles.laterText}>{label}</Text>
          </Pressable>
        ))}
      </View>

      <PrimaryButton
        label={changed ? `Move to ${formatTime(minute)} today` : 'Move it today'}
        disabled={!changed}
        loading={change.isPending && !save.isPending}
        onPress={() => change.mutate({ item_id: item.id, day, minute: minute === item.minute ? null : minute }, saved)}
      />
      <Button
        label="Change it for every day"
        variant="secondary"
        disabled={minute === item.minute}
        loading={save.isPending}
        onPress={saveAlways}
      />

      <View style={styles.links}>
        {href ? (
          <LinkRow
            label={OPEN_LABEL[item.kind]}
            icon="open-outline"
            onPress={() => {
              onClose();
              router.push(href);
            }}
          />
        ) : null}
        {/* A meal with food in it is done; taking the food out opens it again. */}
        {entry.food ? null : (
          <>
            <LinkRow
              label={status === 'done' ? 'Mark as not done' : item.kind === 'meal' ? 'Mark as done without food' : 'Mark as done'}
              icon={status === 'done' ? 'ellipse-outline' : 'checkmark-circle-outline'}
              onPress={() => change.mutate({ item_id: item.id, day, status: status === 'done' ? null : 'done' }, saved)}
            />
            <LinkRow
              label={status === 'skipped' ? 'Bring it back today' : 'Skip it today'}
              icon={status === 'skipped' ? 'arrow-undo-outline' : 'play-skip-forward-outline'}
              onPress={() => change.mutate({ item_id: item.id, day, status: status === 'skipped' ? null : 'skipped' }, saved)}
            />
          </>
        )}
        <LinkRow label="Edit name, days and reminder" icon="create-outline" onPress={onEdit} />
      </View>
    </>
  );
}

function LinkRow({ label, icon, onPress }: { label: string; icon: keyof typeof Ionicons.glyphMap; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.link, pressed && styles.pressed]}
    >
      <Ionicons name={icon} size={20} color={functional.textDim} />
      <Text style={styles.linkText}>{label}</Text>
      <Ionicons name="chevron-forward" size={18} color={functional.textFaint} />
    </Pressable>
  );
}

function Edit({ item, onClose }: { item: PlanItem | null; onClose: () => void }) {
  const [title, setTitle] = useState(item?.title ?? '');
  const [kind, setKind] = useState<PlanKind>(item?.kind ?? 'meal');
  const [minute, setMinute] = useState(item?.minute ?? 12 * 60);
  const [weekdays, setWeekdays] = useState<number[] | null>(item?.weekdays ?? null);
  const [remind, setRemind] = useState(item?.remind ?? true);
  const [error, setError] = useState<string | null>(null);
  const save = useSavePlanItem();
  const remove = useDeletePlanItem();

  const days = weekdays ?? EVERY_DAY;
  function toggleDay(weekday: number) {
    const next = days.includes(weekday) ? days.filter((d) => d !== weekday) : [...days, weekday].sort();
    setWeekdays(next.length === EVERY_DAY.length ? null : next);
  }

  function submit() {
    if (days.length === 0) return setError('Pick at least one day.');
    setError(null);
    save.mutate(
      { id: item?.id, title: title.trim() || KIND_LABEL[kind], kind, minute, weekdays, remind },
      { onSuccess: () => { success(); onClose(); }, onError: (e) => setError(e.message) }
    );
  }

  function confirmRemove(id: string) {
    Alert.alert('Remove this activity?', 'It leaves your day for good, with its reminders.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: () => remove.mutate(id, { onSuccess: onClose, onError: showError }) },
    ]);
  }

  return (
    <>
      <TimePicker value={minute} onChange={setMinute} />

      <TextField label="Name" value={title} onChangeText={setTitle} placeholder={KIND_LABEL[kind]} returnKeyType="done" />

      <View style={styles.field}>
        <Text style={styles.label}>What is it?</Text>
        <View style={styles.chips} accessibilityRole="radiogroup">
          {PLAN_KINDS.map((k) => (
            <Chip key={k} label={KIND_LABEL[k]} selected={k === kind} onPress={() => setKind(k)} />
          ))}
        </View>
      </View>

      <View style={styles.field}>
        <Text style={styles.label}>
          {weekdays === null ? (kind === 'workout' ? 'On your training days' : 'Every day') : 'Only on these days'}
        </Text>
        <View style={styles.weekdays}>
          {WEEKDAY_SHORT.map((label, i) => {
            const on = days.includes(i + 1);
            return (
              <Pressable
                key={label}
                accessibilityRole="checkbox"
                accessibilityLabel={WEEKDAY_LONG[i]}
                accessibilityState={{ checked: on }}
                onPress={() => toggleDay(i + 1)}
                style={[styles.weekday, on && styles.weekdayOn]}
              >
                <Text style={[styles.weekdayText, on && styles.weekdayTextOn]}>{label}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={styles.remind}>
        <Text style={[styles.linkText, styles.flex]}>Remind me</Text>
        <Switch
          accessibilityLabel="Remind me"
          value={remind}
          onValueChange={setRemind}
          trackColor={{ true: accent.ember, false: functional.border }}
          thumbColor={functional.text}
        />
      </View>

      {error ? (
        <Text style={styles.error} accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}
      <PrimaryButton label={item ? 'Save changes' : 'Add activity'} onPress={submit} loading={save.isPending} />
      {item ? (
        <Pressable accessibilityRole="button" onPress={() => confirmRemove(item.id)} style={styles.remove}>
          <Text style={styles.removeText}>Remove activity</Text>
        </Pressable>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  screen: { flex: 1, backgroundColor: functional.background },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.md,
  },
  close: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
    backgroundColor: functional.raised,
  },
  content: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm, gap: spacing.lg },
  later: { flexDirection: 'row', gap: spacing.sm },
  laterButton: {
    flex: 1,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.lg,
    backgroundColor: accent.emberWash,
    borderWidth: 1,
    borderColor: accent.emberLine,
  },
  laterText: { color: functional.text, fontSize: 15, fontWeight: '700' },
  pressed: { opacity: 0.6 },
  links: { marginTop: spacing.sm },
  link: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 56,
    borderTopWidth: 1,
    borderTopColor: functional.border,
  },
  linkText: { flex: 1, color: functional.text, fontSize: 16, fontWeight: '600' },
  field: { gap: spacing.sm },
  label: { color: functional.textDim, fontSize: 13, fontWeight: '600' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  weekdays: { flexDirection: 'row', gap: 4 },
  weekday: {
    flex: 1,
    height: 46,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.md,
    backgroundColor: functional.raised,
    borderWidth: 1,
    borderColor: functional.border,
  },
  weekdayOn: { backgroundColor: accent.ember, borderColor: accent.ember },
  weekdayText: { color: functional.textDim, fontSize: 13, fontWeight: '600' },
  weekdayTextOn: { color: accent.onEmber, fontWeight: '800' },
  remind: { flexDirection: 'row', alignItems: 'center', minHeight: 52 },
  error: { color: dangerText, fontSize: 15 },
  remove: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  removeText: { color: dangerText, fontSize: 15, fontWeight: '600' },
});

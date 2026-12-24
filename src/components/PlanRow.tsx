import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import { success, tap } from '../lib/haptics';
import { foodCount, slotOfItem } from '../lib/meals';
import { untilText, type PlanEntry, type PlanKind } from '../lib/plan';
import { mealHref } from '../lib/reminders';
import { accent, functional, radius } from '../lib/theme';
import { formatTime } from '../lib/time';
import { useChangePlanDay } from '../lib/usePlan';

export const PLAN_ICON = {
  meal: 'restaurant-outline',
  workout: 'barbell-outline',
  water: 'water-outline',
  supplements: 'medkit-outline',
  weight: 'scale-outline',
  bedtime: 'bed-outline',
  sleep: 'moon-outline',
  other: 'time-outline',
} as const satisfies Record<PlanKind, string>;

interface Props {
  entry: PlanEntry;
  day: string;
  nowMinute: number;
  isNext: boolean;
  onPress: () => void;
}

// One activity today. The row opens it, to move or change; the circle ticks it.
// A meal's circle opens the meal instead: logging the food is what ticks it.
// The bedtime list opens too, and is ticked once everything on it is.
export function PlanRow({ entry, day, nowMinute, isNext, onPress }: Props) {
  const change = useChangePlanDay();
  const { item, minute, status, note, moved, food, checklist } = entry;
  const done = status === 'done';
  const over = status !== null;
  const isMeal = item.kind === 'meal';
  const isList = item.kind === 'bedtime';

  const detail = [
    status === 'skipped' ? 'Skipped' : isNext ? untilText(minute, nowMinute) : null,
    moved && !over ? `${isNext ? 'usually' : 'Usually'} ${formatTime(item.minute)}` : null,
    note,
    checklist ? `${checklist.done} of ${checklist.total} done` : null,
    food ? `${foodCount(food.count)}, ${food.kcal} kcal, ${food.protein} g protein` : isMeal && done ? 'No food logged' : null,
  ].filter(Boolean);

  function toggle() {
    if (isList) {
      tap();
      router.push('/bedtime');
      return;
    }
    if (isMeal && (food || !done)) {
      tap();
      router.push(mealHref(slotOfItem(item), item.id));
      return;
    }
    if (done) tap();
    else success();
    change.mutate(
      { item_id: item.id, day, status: done ? null : 'done' },
      { onError: (e) => Alert.alert("Couldn't save", e.message) }
    );
  }

  return (
    <View style={[styles.row, isNext && styles.next]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={[item.title, formatTime(minute), ...detail].join(', ')}
        accessibilityHint="Change the time"
        onPress={onPress}
        style={({ pressed }) => [styles.main, pressed && styles.pressed]}
      >
        <Text style={[styles.time, isNext && styles.timeNext, over && styles.faint]}>{formatTime(minute)}</Text>
        <Ionicons name={PLAN_ICON[item.kind]} size={20} color={isNext ? accent.emberBright : functional.textFaint} />
        <View style={styles.text}>
          <Text style={[styles.title, over && styles.faint]} numberOfLines={1}>
            {item.title}
          </Text>
          {detail.length > 0 ? (
            <Text style={[styles.detail, isNext && styles.detailNext]} numberOfLines={1}>
              {detail.join(', ')}
            </Text>
          ) : null}
        </View>
      </Pressable>
      <Pressable
        accessibilityRole={isMeal || isList ? 'button' : 'checkbox'}
        accessibilityState={isMeal || isList ? undefined : { checked: done }}
        accessibilityLabel={isList ? `Open ${item.title}` : !isMeal ? `${item.title} done` : food ? `See ${item.title}` : done ? `Mark ${item.title} as not done` : `Log ${item.title}`}
        disabled={change.isPending}
        onPress={toggle}
        style={styles.checkArea}
      >
        <View style={[styles.check, done && styles.checkOn]}>
          {done ? <Ionicons name="checkmark" size={17} color={accent.onEmber} /> : isMeal || isList ? <Ionicons name={isMeal ? 'add' : 'chevron-forward'} size={18} color={functional.textDim} /> : null}
        </View>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 54,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  next: { backgroundColor: accent.emberWash, borderColor: accent.emberLine },
  main: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 54, paddingLeft: 10 },
  pressed: { opacity: 0.6 },
  time: { width: 74, color: functional.textDim, fontSize: 15, fontWeight: '700', fontVariant: ['tabular-nums'] },
  timeNext: { color: accent.emberBright },
  text: { flex: 1 },
  title: { color: functional.text, fontSize: 16, fontWeight: '700' },
  detail: { color: functional.textDim, fontSize: 13, marginTop: 1 },
  detailNext: { color: functional.text },
  faint: { color: functional.textFaint },
  checkArea: { width: 50, height: 54, alignItems: 'center', justifyContent: 'center' },
  check: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#4A4A5C',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkOn: { backgroundColor: accent.ember, borderColor: accent.ember },
});

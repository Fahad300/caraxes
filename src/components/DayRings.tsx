import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Image, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';

import { success } from '../lib/haptics';
import { slotOfItem } from '../lib/meals';
import { dayProgress, untilText, type PlanEntry } from '../lib/plan';
import { mealHref } from '../lib/reminders';
import { accent, functional, radius, ringColors, spacing, type RingColors } from '../lib/theme';
import { formatTime } from '../lib/time';
import { useChangePlanDay, useTodayPlan } from '../lib/usePlan';
import { ActivityRings, type Ring } from './ActivityRings';
import { Display } from './Display';
import { PLAN_ICON } from './PlanRow';
import { PlanSheet } from './PlanSheet';
import { RemindersPrompt } from './RemindersPrompt';

const MAX_SIZE = 300;

interface Props {
  proteinG: number;
  proteinTarget: number | null | undefined;
  waterMl: number;
  waterTarget: number;
}

// Logging the food is what ticks a meal off, and the bedtime list has its own
// page; anything else is ticked right here.
const ACTION = {
  meal: { label: 'Log', icon: 'add' },
  bedtime: { label: 'Open', icon: 'chevron-forward' },
  tick: { label: 'Done', icon: 'checkmark' },
} as const;

const openDay = () => router.push({ pathname: '/plan', params: { show: 'day' } });
const litres = (ml: number) => (ml / 1000).toFixed(ml % 100 === 0 ? 1 : 2);

// The day at a glance: routine, protein and water as three rings around what
// is next. The rings open the whole day.
export function DayRings({ proteinG, proteinTarget, waterMl, waterTarget }: Props) {
  const { width } = useWindowDimensions();
  const { ready, day, entries, nowMinute, next } = useTodayPlan();
  const change = useChangePlanDay();
  const [open, setOpen] = useState<PlanEntry | null>(null);

  if (!ready) return null;
  const size = Math.min(MAX_SIZE, width - 2 * spacing.lg - 40);
  const { done, total } = dayProgress(entries);
  const rings: Ring[] = [
    { key: 'routine', fraction: total ? done / total : 0, colors: ringColors.routine, icon: 'flame' },
    { key: 'protein', fraction: proteinTarget ? proteinG / proteinTarget : 0, colors: ringColors.protein, icon: 'restaurant' },
    { key: 'water', fraction: waterTarget ? waterMl / waterTarget : 0, colors: ringColors.water, icon: 'water' },
  ];
  const allClosed = rings.every((r) => r.fraction >= 1);
  const kind = next?.item.kind;
  const action = ACTION[kind === 'meal' || kind === 'bedtime' ? kind : 'tick'];
  const until = next ? untilText(next.minute, nowMinute) : null;

  return (
    <View style={styles.root}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Your day: ${done} of ${total} activities done, protein ${proteinG}${
          proteinTarget ? ` of ${proteinTarget}` : ''
        } grams, water ${litres(waterMl)} of ${litres(waterTarget)} litres`}
        accessibilityHint="Opens your whole day"
        onPress={openDay}
        style={({ pressed }) => pressed && styles.pressed}
      >
        <ActivityRings rings={rings} size={size}>
          {next && until ? (
            <>
              <Ionicons name={PLAN_ICON[next.item.kind]} size={34} color={functional.text} />
              <Text style={styles.until} maxFontSizeMultiplier={1.1}>
                {until.replace('in ', '')}
              </Text>
            </>
          ) : allClosed ? (
            <Image source={require('../../assets/art/emblem.png')} style={styles.emblem} accessibilityIgnoresInvertColors />
          ) : (
            <Ionicons name="moon" size={36} color={functional.textDim} />
          )}
        </ActivityRings>
      </Pressable>

      <View style={styles.stats}>
        <Stat label="Routine" icon="flame" colors={ringColors.routine} value={`${done}`} of={`/${total}`} onPress={openDay} />
        <Stat
          label="Protein"
          icon="restaurant"
          colors={ringColors.protein}
          value={`${proteinG}`}
          of={proteinTarget ? `/${proteinTarget} g` : ' g'}
          onPress={() => router.push('/meals')}
        />
        <Stat
          label="Water"
          icon="water"
          colors={ringColors.water}
          value={litres(waterMl)}
          of={`/${litres(waterTarget)} L`}
          onPress={() => router.push('/water')}
        />
      </View>

      {next ? (
        <View style={styles.next}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Next: ${next.item.title}, ${formatTime(next.minute)}, ${until}`}
            accessibilityHint="Change the time"
            onPress={() => setOpen(next)}
            style={({ pressed }) => [styles.nextText, pressed && styles.pressed]}
          >
            <Display size={22} numberOfLines={1}>
              {next.item.title}
            </Display>
            <Text style={styles.time}>{formatTime(next.minute)}</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={action === ACTION.tick ? `Mark ${next.item.title} as done` : `${action.label} ${next.item.title}`}
            disabled={change.isPending}
            onPress={() => {
              if (next.item.kind === 'meal') {
                router.push(mealHref(slotOfItem(next.item), next.item.id));
                return;
              }
              if (next.item.kind === 'bedtime') {
                router.push('/bedtime');
                return;
              }
              success();
              change.mutate(
                { item_id: next.item.id, day, status: 'done' },
                { onError: (e) => Alert.alert("Couldn't save", e.message) }
              );
            }}
            style={({ pressed }) => [styles.done, pressed && styles.pressed]}
          >
            <Ionicons name={action.icon} size={20} color={accent.emberBright} />
            <Text style={styles.doneText}>{action.label}</Text>
          </Pressable>
        </View>
      ) : total === 0 ? (
        <Pressable accessibilityRole="button" onPress={openDay} style={({ pressed }) => [styles.next, pressed && styles.pressed]}>
          <View style={styles.nextText}>
            <Display size={22}>Plan your day</Display>
            <Text style={styles.time}>Add meals, training and more</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={functional.textFaint} />
        </Pressable>
      ) : null}

      <RemindersPrompt />
      {open ? <PlanSheet entry={open} day={day} onClose={() => setOpen(null)} /> : null}
    </View>
  );
}

interface StatProps {
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  colors: RingColors;
  value: string;
  of: string;
  onPress: () => void;
}

function Stat({ label, icon, colors, value, of, onPress }: StatProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${value}${of.replace('/', ' of ')}`}
      onPress={onPress}
      style={({ pressed }) => [styles.stat, pressed && styles.pressed]}
    >
      <View style={styles.statLabel}>
        <Ionicons name={icon} size={14} color={colors.to} />
        <Text style={styles.label}>{label}</Text>
      </View>
      <Text style={styles.value} numberOfLines={1} adjustsFontSizeToFit>
        {value}
        <Text style={styles.of}>{of}</Text>
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { alignItems: 'center', gap: spacing.lg, paddingTop: spacing.sm, paddingBottom: spacing.xs },
  pressed: { opacity: 0.6 },
  until: { color: functional.text, fontSize: 15, fontWeight: '800', marginTop: 4, textAlign: 'center', maxWidth: 88, fontVariant: ['tabular-nums'] },
  emblem: { width: 92, height: 84, resizeMode: 'contain' },
  stats: { flexDirection: 'row', alignSelf: 'stretch' },
  stat: { flex: 1, minHeight: 48, alignItems: 'center', justifyContent: 'center', gap: 2, paddingHorizontal: 2 },
  statLabel: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  label: { color: functional.textDim, fontSize: 14, fontWeight: '600' },
  value: { color: functional.text, fontSize: 24, fontWeight: '800', letterSpacing: -0.4, fontVariant: ['tabular-nums'] },
  of: { color: functional.textDim, fontSize: 15, fontWeight: '700', letterSpacing: 0 },
  next: {
    alignSelf: 'stretch',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 68,
    paddingLeft: spacing.lg,
    paddingRight: spacing.md,
    borderRadius: radius.xl,
    backgroundColor: functional.elevated,
    borderWidth: 1,
    borderColor: functional.border,
  },
  nextText: { flex: 1, justifyContent: 'center', minHeight: 60 },
  time: { color: functional.textDim, fontSize: 15, fontWeight: '600', fontVariant: ['tabular-nums'] },
  done: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    minHeight: 44,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.pill,
    backgroundColor: accent.emberWash,
    borderWidth: 1,
    borderColor: accent.emberLine,
  },
  doneText: { color: functional.text, fontSize: 16, fontWeight: '700' },
});

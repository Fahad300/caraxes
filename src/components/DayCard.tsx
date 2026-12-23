import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { PlanEntry } from '../lib/plan';
import { accent, functional, spacing } from '../lib/theme';
import { useTodayPlan } from '../lib/usePlan';
import { Button } from './Button';
import { Panel } from './Panel';
import { PlanRow } from './PlanRow';
import { PlanSheet } from './PlanSheet';
import { RemindersPrompt } from './RemindersPrompt';

const SHOWN = 4;

// The part of your day that matters now: what just was, what's next, and the
// two after it.
export function DayCard() {
  const { ready, day, entries, nowMinute, next } = useTodayPlan();
  const [open, setOpen] = useState<PlanEntry | null>(null);

  const from = next ? entries.indexOf(next) - 1 : entries.length - SHOWN;
  const start = Math.max(0, Math.min(from, entries.length - SHOWN));
  const done = entries.filter((e) => e.status === 'done').length;

  if (!ready) return null;
  return (
    <Panel style={styles.card}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Your day, ${done} of ${entries.length} done. See all of it`}
        onPress={() => router.push('/day')}
        style={styles.header}
      >
        <Text style={styles.title}>Your day</Text>
        <Text style={styles.count}>
          {done} of {entries.length} done
        </Text>
        <Text style={styles.all}>See all</Text>
      </Pressable>

      {entries.length === 0 ? (
        <Button label="Plan your day" variant="secondary" onPress={() => router.push('/day')} />
      ) : (
        <View>
          {entries.slice(start, start + SHOWN).map((e) => (
            <PlanRow
              key={e.item.id}
              entry={e}
              day={day}
              nowMinute={nowMinute}
              isNext={e === next}
              onPress={() => setOpen(e)}
            />
          ))}
        </View>
      )}

      <RemindersPrompt />
      {open ? <PlanSheet entry={open} day={day} onClose={() => setOpen(null)} /> : null}
    </Panel>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.xs, paddingHorizontal: spacing.sm, paddingTop: spacing.xs, paddingBottom: spacing.sm },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 44, paddingHorizontal: 10 },
  title: { color: functional.text, fontSize: 17, fontWeight: '700' },
  count: { flex: 1, color: functional.textDim, fontSize: 14, fontVariant: ['tabular-nums'] },
  all: { color: accent.emberBright, fontSize: 15, fontWeight: '700' },
});

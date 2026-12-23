import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';

import type { PlanEntry } from '../lib/plan';
import { accent, functional, spacing } from '../lib/theme';
import { useTodayPlan } from '../lib/usePlan';
import { Button } from './Button';
import { Panel } from './Panel';
import { PlanSheet } from './PlanSheet';
import { RemindersPrompt } from './RemindersPrompt';
import { SunPath } from './SunPath';

// Your day on Home: everything along the path of the sun, what's next in the
// middle.
export function DayCard() {
  const { ready, day, entries, nowMinute, next } = useTodayPlan();
  const [open, setOpen] = useState<PlanEntry | null>(null);

  const done = entries.filter((e) => e.status === 'done').length;

  if (!ready) return null;
  return (
    <Panel style={styles.card}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Your day, ${done} of ${entries.length} done. See all of it`}
        onPress={() => router.push({ pathname: '/plan', params: { show: 'day' } })}
        style={styles.header}
      >
        <Text style={styles.title}>Your day</Text>
        <Text style={styles.count}>
          {done} of {entries.length} done
        </Text>
        <Text style={styles.all}>See all</Text>
      </Pressable>

      {entries.length === 0 ? (
        <Button label="Plan your day" variant="secondary" onPress={() => router.push({ pathname: '/plan', params: { show: 'day' } })} />
      ) : (
        <SunPath day={day} entries={entries} nowMinute={nowMinute} next={next} onOpen={setOpen} />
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

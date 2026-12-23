import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '../components/Button';
import { EmptyState } from '../components/EmptyState';
import { Panel } from '../components/Panel';
import { PlanRow } from '../components/PlanRow';
import { PlanSheet } from '../components/PlanSheet';
import { ProgressBar } from '../components/ProgressBar';
import { RemindersPrompt } from '../components/RemindersPrompt';
import type { PlanEntry } from '../lib/plan';
import { functional, spacing } from '../lib/theme';
import { useTodayPlan } from '../lib/usePlan';

// All of today, in time order, and the place to add to it.
export default function DayScreen() {
  const insets = useSafeAreaInsets();
  const { ready, day, entries, nowMinute, next } = useTodayPlan();
  const [open, setOpen] = useState<PlanEntry | 'new' | null>(null);
  const done = entries.filter((e) => e.status === 'done').length;

  if (!ready) return <View style={styles.screen} />;
  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xxl }]}
    >
      {entries.length > 0 ? (
        <>
          <View style={styles.summary}>
            <Text style={styles.count}>
              {done}
              <Text style={styles.of}> of {entries.length} done today</Text>
            </Text>
            <ProgressBar fraction={done / entries.length} label="Done today" />
          </View>
          <RemindersPrompt />
          <Panel style={styles.list}>
            {entries.map((e) => (
              <PlanRow
                key={e.item.id}
                entry={e}
                day={day}
                nowMinute={nowMinute}
                isNext={e === next}
                onPress={() => setOpen(e)}
              />
            ))}
          </Panel>
          <Text style={styles.hint}>Tap an activity to move it, today or every day.</Text>
        </>
      ) : (
        <EmptyState icon="time-outline" title="Nothing planned today" subtitle="Add meals, training or anything else you want at a set time." />
      )}
      <Button label="Add activity" icon="add" variant="secondary" onPress={() => setOpen('new')} />
      {open ? <PlanSheet entry={open === 'new' ? null : open} day={day} onClose={() => setOpen(null)} /> : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: functional.background },
  content: { paddingHorizontal: spacing.lg, gap: spacing.lg },
  summary: { gap: spacing.md },
  count: { color: functional.text, fontSize: 40, fontWeight: '800', letterSpacing: -0.5, fontVariant: ['tabular-nums'] },
  of: { color: functional.textDim, fontSize: 17, fontWeight: '600', letterSpacing: 0 },
  list: { padding: spacing.sm },
  hint: { color: functional.textDim, fontSize: 14, textAlign: 'center' },
});

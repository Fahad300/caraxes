import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { Button } from './Button';
import { EmptyState } from './EmptyState';
import { Panel } from './Panel';
import { PlanRow } from './PlanRow';
import { PlanSheet } from './PlanSheet';
import { RemindersPrompt } from './RemindersPrompt';
import { SunPath } from './SunPath';
import type { PlanEntry } from '../lib/plan';
import { functional, spacing } from '../lib/theme';
import { useTodayPlan } from '../lib/usePlan';

// All of today: the sun path, then every activity in time order, and the place
// to add to it.
export function DayPlan({ bottomInset }: { bottomInset: number }) {
  const { ready, day, entries, nowMinute, next } = useTodayPlan();
  const [open, setOpen] = useState<PlanEntry | 'new' | null>(null);
  const done = entries.filter((e) => e.status === 'done').length;

  if (!ready) return <View style={styles.screen} />;
  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[styles.content, { paddingBottom: bottomInset + spacing.xxl }]}
    >
      {entries.length > 0 ? (
        <>
          <Panel style={styles.list}>
            <Text style={styles.count}>
              {done} of {entries.length} done today
            </Text>
            <SunPath day={day} entries={entries} nowMinute={nowMinute} next={next} onOpen={setOpen} />
          </Panel>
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
  count: { color: functional.textDim, fontSize: 15, fontWeight: '600', padding: spacing.sm, fontVariant: ['tabular-nums'] },
  list: { padding: spacing.sm },
  hint: { color: functional.textDim, fontSize: 14, textAlign: 'center' },
});

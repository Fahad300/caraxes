import { useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { LineChart } from '../components/Charts';
import { Display } from '../components/Display';
import { Panel } from '../components/Panel';
import { ExerciseClip } from '../components/session/ExerciseClip';
import { MuscleTags, TechniqueSteps } from '../components/TechniqueSteps';
import { todayKey } from '../lib/data';
import { friendlyDate } from '../lib/dates';
import { exerciseMeta } from '../lib/exerciseMeta';
import { useHistory } from '../lib/history';
import { useActiveRoutine } from '../lib/routine';
import { personalRecords, strengthTrend } from '../lib/stats';
import { accent, functional, spacing } from '../lib/theme';
import { FLAME_ROOM } from '../lib/trainer/flame';
import { loadText, weightText } from '../lib/units';
import { useUnit } from '../lib/useUnit';

// One movement: how to do it, and how you've been doing at it.
export default function ExerciseScreen() {
  const { id, name } = useLocalSearchParams<{ id: string; name: string }>();
  const insets = useSafeAreaInsets();
  const meta = exerciseMeta(id, name);
  const { history } = useHistory();
  const unit = useUnit();
  const routine = useActiveRoutine().data;

  const record = useMemo(
    () => personalRecords(history.sets.filter((s) => s.exerciseKey === id))[0],
    [history.sets, id]
  );
  const trend = useMemo(() => strengthTrend(history.sets, id, ''), [history.sets, id]);

  const plan = (routine?.days ?? []).flatMap((d) =>
    d.exercises
      .filter((e) => e.exerciseId === id)
      .map((e) => ({ key: e.id, day: d.name, text: `${e.sets} sets of ${e.repRangeLow}-${e.repRangeHigh}` }))
  );

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + FLAME_ROOM }]}
    >
      <ExerciseClip clip={meta.clip} images={meta.images} name={name} />

      <View style={styles.block}>
        <Display size={25} accessibilityRole="header">
          {name}
        </Display>
        <MuscleTags meta={meta} />
      </View>

      {record ? (
        <Panel style={styles.record}>
          <View style={styles.flex}>
            <Text style={styles.label}>Your best</Text>
            <Text style={styles.recordDate}>{friendlyDate(record.dateKey, todayKey())}</Text>
          </View>
          <Text style={styles.recordValue}>
            {record.weight > 0 ? `${weightText(record.weight, unit)} × ${record.reps}` : `${record.reps} reps`}
          </Text>
        </Panel>
      ) : null}

      {trend.length > 1 ? (
        <Panel style={styles.block}>
          <Text style={styles.label}>Estimated one-rep max</Text>
          <LineChart
            points={trend}
            format={(v) => loadText(v, unit)}
            description={`Estimated one-rep max for ${name}`}
          />
        </Panel>
      ) : null}

      {plan.length > 0 ? (
        <Panel style={styles.block}>
          <Text style={styles.label}>In your routine</Text>
          {plan.map((p) => (
            <View key={p.key} style={styles.planRow}>
              <Text style={styles.planDay}>{p.day}</Text>
              <Text style={styles.planSets}>{p.text}</Text>
            </View>
          ))}
        </Panel>
      ) : null}

      <TechniqueSteps meta={meta} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: functional.background },
  content: { paddingHorizontal: spacing.lg, gap: spacing.lg },
  flex: { flex: 1 },
  block: { gap: spacing.sm },
  label: { color: functional.textDim, fontSize: 14, fontWeight: '600' },
  record: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: accent.goldWash,
    borderColor: accent.goldLine,
  },
  recordDate: { color: functional.textFaint, fontSize: 13, marginTop: 2 },
  recordValue: { color: accent.gold, fontSize: 24, fontWeight: '800', fontVariant: ['tabular-nums'] },
  planRow: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.md },
  planDay: { flex: 1, color: functional.text, fontSize: 16, fontWeight: '600' },
  planSets: { color: functional.textDim, fontSize: 16, fontVariant: ['tabular-nums'] },
});

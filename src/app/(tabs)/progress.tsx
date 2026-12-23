import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { LineChart, WeekBars } from '../../components/Charts';
import { Chip } from '../../components/Chip';
import { Display } from '../../components/Display';
import { EmptyState } from '../../components/EmptyState';
import { Panel } from '../../components/Panel';
import { SectionTitle } from '../../components/SectionTitle';
import { WeekPips } from '../../components/WeekPips';
import { todayKey } from '../../lib/data';
import { friendlyDate } from '../../lib/dates';
import { selection } from '../../lib/haptics';
import { useHistory } from '../../lib/history';
import { daysAgo, personalRecords, strengthTrend, weeklyVolume } from '../../lib/stats';
import { accent, functional, radius, spacing } from '../../lib/theme';
import { useWeekProgress } from '../../lib/useWeekProgress';

const RANGES = [
  { label: '1 month', days: 30, weeks: 5 },
  { label: '3 months', days: 91, weeks: 13 },
  { label: '1 year', days: 365, weeks: 26 },
  { label: 'All', days: 36_500, weeks: 26 },
] as const;

const RECORDS_SHOWN = 5;

// Is it working? Strength on one lift, how much you moved each week, body
// weight, and the best you've ever done.
export default function ProgressTab() {
  const insets = useSafeAreaInsets();
  const { history, isPending } = useHistory();
  const today = todayKey();
  const week = useWeekProgress();
  const [range, setRange] = useState<(typeof RANGES)[number]>(RANGES[1]);
  const [pickedKey, setPickedKey] = useState<string | null>(null);
  const [allRecords, setAllRecords] = useState(false);

  const since = daysAgo(today, range.days);

  // Lifts with a load, most trained first.
  const lifts = useMemo(() => {
    const counts = new Map<string, { key: string; name: string; sets: number }>();
    for (const s of history.sets) {
      if (s.weight <= 0) continue;
      const entry = counts.get(s.exerciseKey) ?? { key: s.exerciseKey, name: s.exerciseName, sets: 0 };
      entry.sets += 1;
      counts.set(s.exerciseKey, entry);
    }
    return [...counts.values()].sort((a, b) => b.sets - a.sets);
  }, [history.sets]);

  const lift = lifts.find((l) => l.key === pickedKey) ?? lifts[0];
  const strength = useMemo(
    () => (lift ? strengthTrend(history.sets, lift.key, since) : []),
    [history.sets, lift, since]
  );
  const volume = useMemo(() => weeklyVolume(history.sets, today, range.weeks), [history.sets, today, range.weeks]);
  const weights = useMemo(
    () => history.weights.filter((w) => w.dateKey >= since).map((w) => ({ dateKey: w.dateKey, value: w.kg })),
    [history.weights, since]
  );
  const records = useMemo(() => personalRecords(history.sets), [history.sets]);

  const gain = strength.length > 1 ? strength[strength.length - 1].value - strength[0].value : null;
  const weightChange = weights.length > 1 ? weights[weights.length - 1].value - weights[0].value : null;

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[styles.content, { paddingTop: insets.top + spacing.sm }]}
      showsVerticalScrollIndicator={false}
    >
      <Display size={26} accessibilityRole="header">
        Progress
      </Display>

      {week.plannedSets > 0 ? (
        <Panel
          onPress={() => router.push('/workout')}
          accessibilityLabel={`This week: ${week.loggedSets} of ${week.plannedSets} sets. Opens your week`}
          style={styles.week}
        >
          <View style={styles.rowBetween}>
            <Text style={styles.label}>This week</Text>
            <Text style={styles.weekValue}>
              {week.loggedSets}
              <Text style={styles.weekOf}> of {week.plannedSets} sets</Text>
            </Text>
          </View>
          <WeekPips days={week.days} />
        </Panel>
      ) : null}

      <View style={styles.ranges} accessibilityRole="radiogroup">
        {RANGES.map((r) => {
          const on = r.label === range.label;
          return (
            <Pressable
              key={r.label}
              accessibilityRole="radio"
              accessibilityState={{ selected: on, checked: on }}
              onPress={() => {
                selection();
                setRange(r);
              }}
              style={[styles.range, on && styles.rangeOn]}
            >
              <Text style={[styles.rangeText, on && styles.rangeTextOn]}>{r.label}</Text>
            </Pressable>
          );
        })}
      </View>

      {isPending ? null : lifts.length === 0 && history.weights.length === 0 ? (
        <EmptyState
          icon="trending-up-outline"
          title="Your progress starts with one set"
          subtitle="Log a workout or a weigh-in and your charts will appear here."
          action={{ label: 'See this week’s workouts', onPress: () => router.push('/workout') }}
        />
      ) : (
        <>
          {lift ? (
            <Panel style={styles.card}>
              <SectionTitle right={<Change value={gain} unit="kg" upIsGood />}>Strength</SectionTitle>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={styles.lifts}
                contentContainerStyle={styles.liftRow}
              >
                {lifts.map((l) => (
                  <Chip key={l.key} label={l.name} selected={l.key === lift.key} onPress={() => setPickedKey(l.key)} />
                ))}
              </ScrollView>
              {strength.length > 0 ? (
                <LineChart
                  key={`${lift.key}-${range.label}`}
                  points={strength}
                  format={(v) => `${Math.round(v)} kg`}
                  description={`Estimated one-rep max for ${lift.name}`}
                />
              ) : (
                <Text style={styles.note}>You haven&apos;t trained this in the last {range.label}.</Text>
              )}
              <Text style={styles.note}>
                {strength.length === 1
                  ? 'One session so far. The line starts with your next one.'
                  : 'The most you could lift once, estimated from your best set each day.'}
              </Text>
            </Panel>
          ) : null}

          {history.sets.length > 0 ? (
            <Panel style={styles.card}>
              <SectionTitle>Weight lifted per week</SectionTitle>
              <WeekBars key={range.label} points={volume} format={(v) => `${Math.round(v).toLocaleString()} kg`} />
            </Panel>
          ) : null}

          <Panel style={styles.card}>
            <SectionTitle right={<Change value={weightChange} unit="kg" />}>Body weight</SectionTitle>
            {weights.length > 0 ? (
              <LineChart
                key={range.label}
                points={weights}
                format={(v) => `${v.toFixed(1)} kg`}
                description="Body weight"
                height={120}
              />
            ) : (
              <Text style={styles.note}>No weigh-ins in this period.</Text>
            )}
            <Pressable accessibilityRole="button" onPress={() => router.push('/weight')} style={styles.link}>
              <Text style={styles.linkText}>Log your weight</Text>
            </Pressable>
          </Panel>

          {records.length > 0 ? (
            <Panel style={styles.card}>
              <SectionTitle right={<Ionicons name="trophy" size={20} color={accent.gold} />}>Personal records</SectionTitle>
              <View>
                {(allRecords ? records : records.slice(0, RECORDS_SHOWN)).map((r, i) => (
                  <Pressable
                    key={r.exerciseKey}
                    accessibilityRole="button"
                    onPress={() =>
                      router.push({ pathname: '/exercise', params: { id: r.exerciseKey, name: r.exerciseName } })
                    }
                    style={[styles.record, i > 0 && styles.recordLine]}
                  >
                    <View style={styles.flex}>
                      <Text style={styles.recordName} numberOfLines={1}>
                        {r.exerciseName}
                      </Text>
                      <Text style={styles.recordDate}>{friendlyDate(r.dateKey, today)}</Text>
                    </View>
                    <Text style={styles.recordValue}>
                      {r.weight > 0 ? `${r.weight} kg × ${r.reps}` : `${r.reps} reps`}
                    </Text>
                  </Pressable>
                ))}
              </View>
              {records.length > RECORDS_SHOWN ? (
                <Pressable accessibilityRole="button" onPress={() => setAllRecords((v) => !v)} style={styles.link}>
                  <Text style={styles.linkText}>{allRecords ? 'Show fewer' : `Show all ${records.length}`}</Text>
                </Pressable>
              ) : null}
            </Panel>
          ) : null}
        </>
      )}
    </ScrollView>
  );
}

// Change across the visible period. Losing body weight isn't good or bad by
// itself, so only strength gains get the accent.
function Change({ value, unit, upIsGood }: { value: number | null; unit: string; upIsGood?: boolean }) {
  if (value === null || Math.abs(value) < 0.05) return null;
  const up = value > 0;
  return (
    <View style={styles.change} accessible accessibilityLabel={`${up ? 'Up' : 'Down'} ${Math.abs(value).toFixed(1)} ${unit}`}>
      <Ionicons
        name={up ? 'arrow-up' : 'arrow-down'}
        size={15}
        color={up && upIsGood ? accent.emberBright : functional.textDim}
      />
      <Text style={styles.changeText}>
        {Math.abs(value).toFixed(1)} {unit}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: functional.background },
  content: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xxl + 16, gap: spacing.md },
  flex: { flex: 1 },
  ranges: {
    flexDirection: 'row',
    padding: 3,
    borderRadius: radius.lg,
    backgroundColor: functional.elevated,
    borderWidth: 1,
    borderColor: functional.border,
  },
  range: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md },
  rangeOn: { backgroundColor: '#33333F' },
  rangeText: { color: functional.textDim, fontSize: 14, fontWeight: '600' },
  rangeTextOn: { color: functional.text, fontWeight: '700' },
  card: { gap: spacing.md },
  week: { gap: spacing.md, paddingVertical: 14 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  label: { color: functional.textDim, fontSize: 14, fontWeight: '600' },
  weekValue: { color: functional.text, fontSize: 18, fontWeight: '800', fontVariant: ['tabular-nums'] },
  weekOf: { color: functional.textDim, fontSize: 14, fontWeight: '600' },
  lifts: { marginHorizontal: -spacing.lg, flexGrow: 0 },
  liftRow: { gap: spacing.sm, paddingHorizontal: spacing.lg },
  note: { color: functional.textDim, fontSize: 14, lineHeight: 20 },
  link: { minHeight: 44, justifyContent: 'center', marginBottom: -spacing.sm },
  linkText: { color: accent.emberBright, fontSize: 15, fontWeight: '700' },
  record: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 62 },
  recordLine: { borderTopWidth: 1, borderTopColor: functional.border },
  recordName: { color: functional.text, fontSize: 16, fontWeight: '600' },
  recordDate: { color: functional.textDim, fontSize: 14, marginTop: 1 },
  recordValue: { color: accent.gold, fontSize: 17, fontWeight: '800', fontVariant: ['tabular-nums'] },
  change: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  changeText: { color: functional.text, fontSize: 15, fontWeight: '700', fontVariant: ['tabular-nums'] },
});

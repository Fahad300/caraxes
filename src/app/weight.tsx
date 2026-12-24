import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert, FlatList, StyleSheet, Text, View } from 'react-native';

import { Button } from '../components/Button';
import { LineChart } from '../components/Charts';
import { EmptyState } from '../components/EmptyState';
import { EntryRow } from '../components/EntryRow';
import { NumberStepper } from '../components/onboarding/NumberStepper';
import { PrimaryButton } from '../components/onboarding/PrimaryButton';
import { Panel } from '../components/Panel';
import { ProgressBar } from '../components/ProgressBar';
import { SectionTitle } from '../components/SectionTitle';
import { todayKey, useDeleteWeight, useLogWeight, useWeights } from '../lib/data';
import { daysBetween, friendlyDate, inlineDate } from '../lib/dates';
import { success } from '../lib/haptics';
import { LIMITS } from '../lib/onboarding';
import { useProfile } from '../lib/profile';
import { dangerText, functional, spacing } from '../lib/theme';
import { FLAME_ROOM } from '../lib/trainer/flame';
import { bodyKg, bodyWeight, fromKg, weightText } from '../lib/units';
import { useUnit } from '../lib/useUnit';
import { average } from '../lib/weight';

const FIRST_WEIGHT_KG = 75;
// Weights added to your journey can be from long ago. They belong in the chart
// and your goal, but not in an average of how you are doing lately.
const TREND_DAYS = 60;

// Trend is the average of your latest 7 entries against the 7 before them,
// never a day-to-day change: the normal water and glycogen swing across a
// week must not read as fat gain.
export default function WeightScreen() {
  const weights = useWeights();
  const entries = useMemo(() => weights.data ?? [], [weights.data]);
  const profile = useProfile().data;
  const unit = useUnit();
  const logWeight = useLogWeight();
  const deleteWeight = useDeleteWeight();

  // Opens on your last weight, so a morning weigh-in is a nudge and a tap.
  const [picked, setPicked] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const today = todayKey();
  const latest = entries[0] ?? null;
  const loggedToday = latest?.logged_on === today;
  const value = picked ?? fromKg(latest?.weight_kg ?? FIRST_WEIGHT_KG, unit);

  const points = useMemo(
    () => [...entries].reverse().map((e) => ({ dateKey: e.logged_on, value: e.weight_kg })),
    [entries]
  );

  const trend = useMemo(() => {
    const lately = entries.filter((e) => daysBetween(e.logged_on, entries[0].logged_on) <= TREND_DAYS);
    const recent = average(lately.slice(0, 7));
    const before = average(lately.slice(7, 14));
    if (recent === null) return null;
    if (before === null) return `Your recent average is ${bodyWeight(recent, unit)} ${unit}. A trend appears after a few more days.`;
    const delta = recent - before;
    if (Math.abs(delta) <= 0.2) return `Holding steady at ${bodyWeight(recent, unit)} ${unit} on average.`;
    return `Your average is ${delta < 0 ? 'down' : 'up'} ${bodyWeight(Math.abs(delta), unit)} ${unit}, comparing your last 7 weigh-ins with the 7 before.`;
  }, [entries, unit]);

  // Progress from your earliest entry toward the target weight.
  const target = profile?.target_weight_kg ?? null;
  const start = entries.at(-1)?.weight_kg ?? null;
  const goal =
    target !== null && start !== null && latest && start !== target
      ? { fraction: (start - latest.weight_kg) / (start - target), toGo: Math.abs(latest.weight_kg - target) }
      : null;

  function submit() {
    setError(null);
    logWeight.mutate(bodyKg(value, unit), {
      onSuccess: () => {
        success();
        setPicked(null);
      },
      onError: (e) => setError(e.message),
    });
  }

  function confirmDelete(id: string, date: string) {
    Alert.alert('Delete this weigh-in?', `The weight from ${date} will be removed.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => deleteWeight.mutate(id, { onError: (e) => Alert.alert("Couldn't delete", e.message) }),
      },
    ]);
  }

  return (
    <FlatList
      style={styles.container}
      data={entries}
      keyExtractor={(e) => e.id}
      contentContainerStyle={styles.list}
      keyboardShouldPersistTaps="handled"
      ListHeaderComponent={
        <View style={styles.header}>
          <Panel style={styles.form}>
            <NumberStepper
              // Remount when the starting value changes underneath it.
              key={`${latest?.id ?? 'first'}-${unit}`}
              label={loggedToday ? 'Logged today. Change it if you need to' : 'This morning'}
              value={value}
              min={Math.ceil(fromKg(LIMITS.weightKg[0], unit))}
              max={Math.floor(fromKg(LIMITS.weightKg[1], unit))}
              step={0.1}
              decimals={1}
              unit={unit}
              onChange={setPicked}
            />
            {error ? (
              <Text style={styles.error} accessibilityLiveRegion="polite">
                {error}
              </Text>
            ) : null}
            <PrimaryButton
              label={loggedToday ? 'Update weight' : 'Log weight'}
              onPress={submit}
              loading={logWeight.isPending}
              disabled={loggedToday && picked === null}
            />
          </Panel>
          <Button label="Bring in from Apple Health" variant="secondary" onPress={() => router.push('/health')} />

          {points.length > 0 ? (
            <Panel style={styles.card}>
              <LineChart points={points} format={(v) => `${bodyWeight(v, unit)} ${unit}`} description="Body weight" />
              {trend ? <Text style={styles.trend}>{trend}</Text> : null}
            </Panel>
          ) : null}

          {goal && target !== null ? (
            <Panel style={styles.card}>
              <View style={styles.goalRow}>
                <Text style={styles.goalLabel}>Target {weightText(target, unit)}</Text>
                <Text style={styles.goalValue}>{bodyWeight(goal.toGo, unit)} {unit} to go</Text>
              </View>
              <ProgressBar fraction={goal.fraction} label="Progress to target weight" />
            </Panel>
          ) : null}

          {entries.length > 0 ? <SectionTitle>Weigh-ins</SectionTitle> : null}
        </View>
      }
      ListEmptyComponent={
        weights.isPending ? undefined : (
          <EmptyState icon="scale-outline" title="No weigh-ins yet" subtitle="Weigh yourself in the morning for the steadiest trend." />
        )
      }
      renderItem={({ item }) => (
        <EntryRow
          title={friendlyDate(item.logged_on, today)}
          value={`${bodyWeight(item.weight_kg, unit)} ${unit}`}
          deleteLabel={`Delete weigh-in from ${friendlyDate(item.logged_on, today)}`}
          onDelete={() => confirmDelete(item.id, inlineDate(item.logged_on, today))}
        />
      )}
    />
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: functional.background },
  list: { padding: spacing.lg, paddingBottom: FLAME_ROOM + spacing.xxl, gap: spacing.sm },
  header: { gap: spacing.md, marginBottom: spacing.xs },
  form: { gap: spacing.lg },
  card: { gap: spacing.md },
  trend: { color: functional.textDim, fontSize: 15, lineHeight: 21 },
  goalRow: { flexDirection: 'row', justifyContent: 'space-between' },
  goalLabel: { color: functional.text, fontSize: 16, fontWeight: '700' },
  goalValue: { color: functional.textDim, fontSize: 16, fontVariant: ['tabular-nums'] },
  error: { color: dangerText, fontSize: 15 },
});

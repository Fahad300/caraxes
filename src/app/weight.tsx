import { useMemo, useState } from 'react';
import { Alert, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '../components/Button';
import { ProgressBar } from '../components/ProgressBar';
import { TextField } from '../components/TextField';
import { todayKey, useDeleteWeight, useLogWeight, useWeights } from '../lib/data';
import { LIMITS, inRange, parseNumber } from '../lib/onboarding';
import { useProfile } from '../lib/profile';
import { dangerText, functional, radius, spacing } from '../lib/theme';
import { average } from '../lib/weight';

// Trend is the average of your latest 7 entries against the 7 before them,
// never a day-to-day change: the normal water and glycogen swing across a
// week must not read as fat gain.
export default function WeightScreen() {
  const weights = useWeights();
  const entries = useMemo(() => weights.data ?? [], [weights.data]);
  const profile = useProfile().data;
  const logWeight = useLogWeight();
  const deleteWeight = useDeleteWeight();

  const [input, setInput] = useState('');
  const [error, setError] = useState<string | null>(null);

  const today = todayKey();
  const loggedToday = entries.some((e) => e.logged_on === today);

  const { latest, trend } = useMemo(() => {
    const thisWeek = average(entries.slice(0, 7));
    const lastWeek = average(entries.slice(7, 14));
    let label = 'Log a few more days to see a trend.';
    if (thisWeek !== null && lastWeek !== null) {
      const delta = thisWeek - lastWeek;
      const direction = delta > 0.2 ? 'up' : delta < -0.2 ? 'down' : 'flat';
      label = `Weekly average ${direction} (${delta >= 0 ? '+' : '−'}${Math.abs(delta).toFixed(1)} kg vs the week before)`;
    } else if (thisWeek !== null) {
      label = `This week's average: ${thisWeek.toFixed(1)} kg`;
    }
    return { latest: entries[0] ?? null, trend: label };
  }, [entries]);

  // Progress from your earliest entry toward the target weight.
  const target = profile?.target_weight_kg ?? null;
  const start = entries.length > 0 ? entries[entries.length - 1].weight_kg : null;
  const progress = useMemo(() => {
    if (target === null || start === null || latest === null || start === target) return null;
    const fraction = (start - latest.weight_kg) / (start - target);
    return { fraction: Math.min(1, Math.max(0, fraction)), toGo: Math.abs(latest.weight_kg - target) };
  }, [target, start, latest]);

  const range = useMemo(() => {
    if (entries.length === 0) return { min: 0, span: 1 };
    const values = entries.map((e) => e.weight_kg);
    const min = Math.min(...values);
    return { min, span: Math.max(...values) - min || 1 };
  }, [entries]);

  function submit() {
    const kg = parseNumber(input);
    if (!inRange(kg, LIMITS.weightKg)) {
      setError('Enter your weight in kg, between 30 and 300.');
      return;
    }
    setError(null);
    logWeight.mutate(Math.round(kg * 10) / 10, {
      onSuccess: () => setInput(''),
      onError: (e) => setError(e.message),
    });
  }

  function confirmDelete(id: string, date: string) {
    Alert.alert('Delete this entry?', `The weight logged on ${date} will be removed.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => deleteWeight.mutate(id, { onError: (e) => Alert.alert("Couldn't delete", e.message) }),
      },
    ]);
  }

  return (
    <View style={styles.container}>
      <FlatList
        data={entries}
        keyExtractor={(e) => e.id}
        contentContainerStyle={styles.list}
        ListHeaderComponent={
          <View style={styles.header}>
            <View style={styles.summary}>
              <Text style={styles.latest}>{latest ? `${latest.weight_kg.toFixed(1)} kg` : '-'}</Text>
              <Text style={styles.latestDate}>{latest ? latest.logged_on : 'No entries yet'}</Text>
              <Text style={styles.trend}>{trend}</Text>
              <Text style={styles.trendNote}>Based on weekly averages, not day-to-day change.</Text>
            </View>

            {progress && target !== null ? (
              <View style={styles.goal}>
                <View style={styles.goalRow}>
                  <Text style={styles.goalLabel}>Target {target} kg</Text>
                  <Text style={styles.goalValue}>{progress.toGo.toFixed(1)} kg to go</Text>
                </View>
                <ProgressBar fraction={progress.fraction} />
              </View>
            ) : null}

            <View style={styles.form}>
              <TextField
                label={loggedToday ? "Today's weight (kg), replaces today's entry" : "Today's weight (kg)"}
                value={input}
                onChangeText={(text) => {
                  setInput(text);
                  setError(null);
                }}
                placeholder="e.g. 84.5"
                keyboardType="decimal-pad"
                returnKeyType="done"
                onSubmitEditing={submit}
              />
              {error ? (
                <Text style={styles.error} accessibilityLiveRegion="polite">
                  {error}
                </Text>
              ) : null}
              <Button label="Log weight" onPress={submit} loading={logWeight.isPending} />
            </View>

            {entries.length > 0 ? <Text style={styles.historyTitle}>History</Text> : null}
          </View>
        }
        ListEmptyComponent={
          weights.isPending ? null : (
            <Text style={styles.empty}>Nothing logged yet. Add today&apos;s weight above.</Text>
          )
        }
        renderItem={({ item }) => {
          const width = 20 + ((item.weight_kg - range.min) / range.span) * 80;
          return (
            <Pressable
              accessibilityRole="button"
              accessibilityHint="Opens delete for this entry"
              onPress={() => confirmDelete(item.id, item.logged_on)}
              style={styles.entry}
            >
              <Text style={styles.entryDate}>{item.logged_on}</Text>
              <View style={styles.barTrack}>
                <View style={[styles.bar, { width: `${width}%` }]} />
              </View>
              <Text style={styles.entryWeight}>{item.weight_kg.toFixed(1)}</Text>
            </Pressable>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: functional.background },
  list: { padding: spacing.lg, gap: spacing.sm },
  header: { gap: spacing.xl, marginBottom: spacing.sm },
  summary: { alignItems: 'center', gap: 2 },
  latest: { color: functional.text, fontSize: 40, fontWeight: '800', fontVariant: ['tabular-nums'] },
  latestDate: { color: functional.textDim },
  trend: { color: functional.text, fontWeight: '600', textAlign: 'center', marginTop: spacing.sm },
  trendNote: { color: functional.textFaint, fontSize: 11 },
  goal: { backgroundColor: functional.elevated, borderRadius: radius.xl, padding: spacing.md, gap: spacing.sm },
  goalRow: { flexDirection: 'row', justifyContent: 'space-between' },
  goalLabel: { color: functional.textDim, fontSize: 13, fontWeight: '600' },
  goalValue: { color: functional.text, fontSize: 13, fontWeight: '700' },
  form: { gap: spacing.md },
  error: { color: dangerText, fontSize: 14 },
  historyTitle: { color: functional.text, fontSize: 16, fontWeight: '800' },
  empty: { color: functional.textDim, textAlign: 'center', marginTop: spacing.lg },
  entry: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 44 },
  entryDate: { color: functional.textDim, width: 96, fontSize: 13, fontVariant: ['tabular-nums'] },
  barTrack: { flex: 1, height: 10, backgroundColor: functional.elevated, borderRadius: 5, overflow: 'hidden' },
  bar: { height: '100%', backgroundColor: functional.text, borderRadius: 5 },
  entryWeight: { color: functional.text, width: 48, textAlign: 'right', fontVariant: ['tabular-nums'] },
});

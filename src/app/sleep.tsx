import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, FlatList, Image, Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '../components/Button';
import { EmptyState } from '../components/EmptyState';
import { EntryRow } from '../components/EntryRow';
import { PrimaryButton } from '../components/onboarding/PrimaryButton';
import { Panel } from '../components/Panel';
import { SectionTitle } from '../components/SectionTitle';
import { friendlyDate } from '../lib/dates';
import { selection, success } from '../lib/haptics';
import { todayKey, useDeleteSleep, useLogSleep, useSleepLogs } from '../lib/sleep';
import { dangerText, functional, radius, spacing } from '../lib/theme';
import { FLAME_ROOM } from '../lib/trainer/flame';
import { DAY_MINUTES as DAY, clockTime, formatTime, minuteOfDay } from '../lib/time';

const STEP = 15;
const DEFAULT_BED = 23 * 60;
const DEFAULT_WAKE = 7 * 60;

function hoursMinutes(totalMinutes: number): string {
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

export default function SleepScreen() {
  const logs = useSleepLogs(14).data ?? [];
  const logSleep = useLogSleep();
  const deleteSleep = useDeleteSleep();

  // Both open on the times of your latest night: most people keep similar hours.
  const [pickedBed, setBed] = useState<number | null>(null);
  const [pickedWake, setWake] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const today = todayKey();
  const latest = logs[0];
  const loggedToday = latest?.logged_on === today;
  const bed = pickedBed ?? (latest ? minuteOfDay(new Date(latest.bed_time)) : DEFAULT_BED);
  const wake = pickedWake ?? (latest ? minuteOfDay(new Date(latest.wake_time)) : DEFAULT_WAKE);
  const asleep = (wake - bed + DAY) % DAY;

  const week = logs.slice(0, 7);
  const average = week.length > 1 ? Math.round(week.reduce((sum, l) => sum + l.duration_minutes, 0) / week.length) : null;

  function save() {
    setError(null);
    const time = (minutes: number) => ({ hour: Math.floor(minutes / 60), minute: minutes % 60 });
    logSleep.mutate(
      { loggedOn: today, bed: time(bed), wake: time(wake) },
      {
        onSuccess: () => {
          success();
          setBed(null);
          setWake(null);
        },
        onError: (e) => setError(e.message),
      }
    );
  }

  function confirmRemove(id: string) {
    Alert.alert('Remove this night?', 'It will no longer count in your averages.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: () => deleteSleep.mutate(id, { onError: (e) => Alert.alert("Couldn't remove", e.message) }),
      },
    ]);
  }

  return (
    <FlatList
      style={styles.screen}
      contentContainerStyle={styles.content}
      data={logs}
      keyExtractor={(item) => item.id}
      ListHeaderComponent={
        <View style={styles.header}>
          <Image
            source={require('../../assets/art/sleeping-dragon.png')}
            style={styles.art}
            accessibilityIgnoresInvertColors
          />
          <View style={styles.summary}>
            <Text style={styles.duration} accessibilityLiveRegion="polite">
              {hoursMinutes(asleep)}
            </Text>
            <Text style={styles.summaryText}>
              {loggedToday ? 'Last night, saved' : 'Last night'}
              {average !== null ? `. You average ${hoursMinutes(average)}` : ''}
            </Text>
          </View>

          <Panel style={styles.form}>
            <View style={styles.times}>
              <TimeControl label="Went to bed" icon="moon" value={bed} onChange={setBed} />
              <TimeControl label="Woke up" icon="sunny" value={wake} onChange={setWake} />
            </View>
            {error ? <Text style={styles.error}>{error}</Text> : null}
            <PrimaryButton
              label={loggedToday ? 'Update last night' : 'Save last night'}
              onPress={save}
              loading={logSleep.isPending}
              disabled={loggedToday && pickedBed === null && pickedWake === null}
            />
          </Panel>
          <Button label="Bring in from Apple Health" variant="secondary" onPress={() => router.push('/health')} />

          {logs.length > 0 ? <SectionTitle>Recent nights</SectionTitle> : null}
        </View>
      }
      renderItem={({ item }) => (
        <EntryRow
          title={friendlyDate(item.logged_on, today)}
          detail={`${clockTime(item.bed_time)} to ${clockTime(item.wake_time)}`}
          value={hoursMinutes(item.duration_minutes)}
          deleteLabel={`Remove ${friendlyDate(item.logged_on, today)}`}
          onDelete={() => confirmRemove(item.id)}
        />
      )}
      ListEmptyComponent={
        <EmptyState icon="moon-outline" title="No nights logged yet" subtitle="Set your times above and save. It takes a few seconds each morning." />
      }
    />
  );
}

// A clock time nudged a quarter of an hour at a time, wrapping past midnight.
function TimeControl({
  label,
  icon,
  value,
  onChange,
}: {
  label: string;
  icon: 'moon' | 'sunny';
  value: number;
  onChange: (minutes: number) => void;
}) {
  function move(by: number) {
    selection();
    onChange((value + by + DAY) % DAY);
  }
  return (
    <View style={styles.time}>
      <View style={styles.timeLabel}>
        <Ionicons name={icon} size={15} color={functional.textDim} />
        <Text style={styles.timeLabelText}>{label}</Text>
      </View>
      <Text style={styles.timeValue}>{formatTime(value)}</Text>
      <View style={styles.timeButtons}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${label}, 15 minutes earlier`}
          onPress={() => move(-STEP)}
          style={({ pressed }) => [styles.timeButton, pressed && styles.pressed]}
        >
          <Ionicons name="remove" size={24} color={functional.text} />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${label}, 15 minutes later`}
          onPress={() => move(STEP)}
          style={({ pressed }) => [styles.timeButton, pressed && styles.pressed]}
        >
          <Ionicons name="add" size={24} color={functional.text} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: functional.background },
  content: { paddingHorizontal: spacing.lg, paddingBottom: FLAME_ROOM + spacing.xxl, gap: spacing.sm },
  header: { gap: spacing.lg, marginBottom: spacing.xs },
  art: { width: '100%', height: 176, resizeMode: 'contain' },
  summary: { alignItems: 'center', marginTop: -spacing.lg },
  duration: { color: functional.text, fontSize: 46, fontWeight: '800', letterSpacing: -1, fontVariant: ['tabular-nums'] },
  summaryText: { color: functional.textDim, fontSize: 16 },
  form: { gap: spacing.lg },
  times: { flexDirection: 'row', gap: spacing.lg },
  time: { flex: 1, alignItems: 'center', gap: spacing.xs },
  timeLabel: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  timeLabelText: { color: functional.textDim, fontSize: 14, fontWeight: '600' },
  timeValue: { color: functional.text, fontSize: 28, fontWeight: '800', letterSpacing: -0.5, fontVariant: ['tabular-nums'] },
  timeButtons: { flexDirection: 'row', gap: spacing.sm, alignSelf: 'stretch' },
  timeButton: {
    flex: 1,
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.md,
    backgroundColor: functional.raised,
    borderWidth: 1,
    borderColor: functional.border,
  },
  pressed: { opacity: 0.6 },
  error: { color: dangerText, fontSize: 15 },
});

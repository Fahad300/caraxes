import { Ionicons } from '@expo/vector-icons';
import { useEffect, useMemo, useState } from 'react';
import { Animated, Image, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { success } from '../../lib/haptics';
import { useHistory } from '../../lib/history';
import { useMotion } from '../../lib/motion';
import { levelFor, personalRecords, totalXp, volumeOf, workoutXp } from '../../lib/stats';
import { accent, functional, radius, spacing } from '../../lib/theme';
import { formatDuration } from '../../lib/time';
import { loadText, weightText } from '../../lib/units';
import { useTargets } from '../../lib/useBadges';
import { useUnit } from '../../lib/useUnit';
import type { DaySession } from '../../lib/workout';
import { Display } from '../Display';
import { EmberGlow } from '../EmberGlow';
import { PrimaryButton } from '../onboarding/PrimaryButton';
import { ProgressBar } from '../ProgressBar';
import { WorkoutNoteCard } from '../trainer/WorkoutNoteCard';

interface Props {
  session: DaySession;
  dayName: string;
  onDone: () => void;
}

// The payoff: what this workout added up to, any records it broke, and where
// that leaves your level.
export function SessionSummary({ session, dayName, onDone }: Props) {
  const insets = useSafeAreaInsets();
  const { history } = useHistory();
  const targets = useTargets();
  const unit = useUnit();
  const { reduced } = useMotion();
  const [arrive] = useState(() => new Animated.Value(0));

  useEffect(() => {
    success();
    const animation = Animated.spring(arrive, { toValue: 1, friction: 7, tension: 50, useNativeDriver: true });
    animation.start();
    return () => animation.stop();
  }, [arrive]);

  const records = useMemo(() => {
    const before = new Map(
      personalRecords(history.sets.filter((s) => s.sessionId !== session.id)).map((r) => [r.exerciseKey, r])
    );
    return personalRecords(history.sets).filter((r) => {
      const old = before.get(r.exerciseKey);
      return old && (old.weight !== r.weight || old.reps !== r.reps);
    });
  }, [history.sets, session.id]);

  const seconds = Math.max(
    0,
    Math.floor((Date.parse(session.endedAt ?? session.startedAt) - Date.parse(session.startedAt)) / 1000)
  );
  const sets = session.sets.filter((s) => !s.warmup);
  const volume = volumeOf(sets.map((s) => ({ weight: s.weight ?? 0, reps: s.reps ?? 0 })));
  const entry = history.sessions.find((s) => s.id === session.id);
  const gained = entry ? workoutXp(entry) : 0;
  const level = levelFor(totalXp(history, targets));

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <EmberGlow id="summaryGlow" height={520} opacity={0.24} />
      <ScrollView contentContainerStyle={styles.content}>
        <Animated.View
          style={[
            styles.hero,
            {
              opacity: arrive,
              transform: reduced
                ? []
                : [{ scale: arrive.interpolate({ inputRange: [0, 1], outputRange: [0.86, 1] }) }],
            },
          ]}
        >
          <Image
            source={require('../../../assets/art/dragon-mark.png')}
            style={styles.mark}
            accessibilityIgnoresInvertColors
          />
          <Display size={30} style={styles.centered} accessibilityRole="header">
            Workout finished
          </Display>
          <Text style={styles.day}>{dayName}</Text>
        </Animated.View>

        <View style={styles.stats}>
          <Stat value={String(sets.length)} label={sets.length === 1 ? 'set' : 'sets'} />
          <Stat value={loadText(volume, unit).split(' ')[0]} label={`${unit} lifted`} />
          <Stat value={formatDuration(seconds)} label="time" />
        </View>

        {records.length > 0 ? (
          <View style={styles.records}>
            <View style={styles.recordsTitle}>
              <Ionicons name="trophy" size={20} color={accent.gold} />
              <Text style={styles.recordsHeading}>
                {records.length === 1 ? 'New personal record' : `${records.length} new personal records`}
              </Text>
            </View>
            {records.map((r) => (
              <View key={r.exerciseKey} style={styles.record}>
                <Text style={styles.recordName} numberOfLines={1}>
                  {r.exerciseName}
                </Text>
                <Text style={styles.recordValue}>{r.weight > 0 ? `${weightText(r.weight, unit)} × ${r.reps}` : `${r.reps} reps`}</Text>
              </View>
            ))}
          </View>
        ) : null}

        <WorkoutNoteCard sessionId={session.id} />

        <View style={styles.level}>
          <View style={styles.levelRow}>
            <Text style={styles.levelName}>
              Level {level.level}, {level.rank}
            </Text>
            <Text style={styles.gained}>+{gained} XP</Text>
          </View>
          <ProgressBar fraction={level.into / level.needed} label="Progress to the next level" />
          <Text style={styles.levelLeft}>
            {(level.needed - level.into).toLocaleString()} XP to level {level.level + 1}
          </Text>
        </View>
      </ScrollView>
      <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.md }]}>
        <PrimaryButton label="Done" onPress={onDone} />
      </View>
    </View>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <View style={styles.stat} accessible accessibilityLabel={`${value} ${label}`}>
      <Text style={styles.statValue} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: functional.background },
  content: { padding: spacing.xl, gap: spacing.lg, flexGrow: 1, justifyContent: 'center' },
  hero: { alignItems: 'center', gap: spacing.xs, marginBottom: spacing.sm },
  mark: { width: 150, height: 178, resizeMode: 'contain', marginBottom: spacing.sm },
  centered: { textAlign: 'center' },
  day: { color: functional.textDim, fontSize: 16, fontWeight: '600', textAlign: 'center' },
  stats: { flexDirection: 'row', gap: 10 },
  stat: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing.xs,
    borderRadius: radius.xl,
    backgroundColor: functional.elevated,
    borderWidth: 1,
    borderColor: functional.border,
  },
  statValue: { color: functional.text, fontSize: 26, fontWeight: '800', letterSpacing: -0.5, fontVariant: ['tabular-nums'] },
  statLabel: { color: functional.textDim, fontSize: 13, fontWeight: '600' },
  records: {
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.xl,
    backgroundColor: accent.goldWash,
    borderWidth: 1,
    borderColor: accent.goldLine,
  },
  recordsTitle: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  recordsHeading: { color: accent.gold, fontSize: 16, fontWeight: '700' },
  record: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.md },
  recordName: { flex: 1, color: functional.text, fontSize: 16 },
  recordValue: { color: functional.text, fontSize: 16, fontWeight: '800', fontVariant: ['tabular-nums'] },
  level: { gap: spacing.sm },
  levelRow: { flexDirection: 'row', justifyContent: 'space-between' },
  levelName: { color: functional.text, fontSize: 16, fontWeight: '700' },
  gained: { color: accent.gold, fontSize: 16, fontWeight: '800', fontVariant: ['tabular-nums'] },
  levelLeft: { color: functional.textDim, fontSize: 14 },
  footer: { paddingHorizontal: spacing.xl, paddingTop: spacing.sm },
});

import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { scoreWord } from '../../lib/score';
import { daysAgo } from '../../lib/stats';
import { functional, spacing } from '../../lib/theme';
import { hasLogs, scoreFor } from '../../lib/trainer/days';
import { useDayEnd } from '../../lib/trainer/reviewTime';
import { useReview, useTrainerData } from '../../lib/trainer/trainer';
import { useNow } from '../../lib/usePlan';
import { localDateKey } from '../../lib/week';
import { Panel } from '../Panel';
import { ProgressRing } from '../ProgressRing';

const MORNING_ENDS = 12;

// The daily score on Home. In the morning it offers yesterday's review if you
// went to bed without it.
export function ScoreCard() {
  const { data } = useTrainerData();
  const now = useNow();
  const today = localDateKey(now);
  const yesterday = daysAgo(today, 1);
  const { over } = useDayEnd();
  const missed = useReview(yesterday);

  const catchUp = !!data && now.getHours() < MORNING_ENDS && missed.data === null && hasLogs(data, yesterday);
  const day = catchUp ? yesterday : today;
  const result = useMemo(() => (data ? scoreFor(data, day) : null), [data, day]);

  if (!result) return null;
  const title = catchUp ? 'Yesterday’s score' : 'Today’s score';
  const line = catchUp || over ? scoreWord(result.score) : 'So far today';
  return (
    <Panel
      onPress={() => router.push({ pathname: '/trainer', params: { day } })}
      accessibilityLabel={`${title}: ${result.score} of 100. ${line}. Opens your trainer`}
      style={styles.card}
    >
      <ProgressRing fraction={result.score / 100} value={String(result.score)} size={68} strokeWidth={6} />
      <View style={styles.text}>
        <Text style={styles.label}>{title}</Text>
        <Text style={styles.line}>{line}</Text>
        <Text style={styles.caption}>{catchUp || over ? 'See your review' : 'Your score and trainer'}</Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={functional.textFaint} />
    </Panel>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg, paddingVertical: 14 },
  text: { flex: 1, gap: 1 },
  label: { color: functional.textDim, fontSize: 14, fontWeight: '600' },
  line: { color: functional.text, fontSize: 20, fontWeight: '800' },
  caption: { color: functional.textFaint, fontSize: 13 },
});

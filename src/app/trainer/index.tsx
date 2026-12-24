import { Ionicons } from '@expo/vector-icons';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '../../components/Button';
import { Panel } from '../../components/Panel';
import { ProgressRing } from '../../components/ProgressRing';
import { SectionTitle } from '../../components/SectionTitle';
import { ConnectCard } from '../../components/trainer/ConnectCard';
import { ScoreBreakdown } from '../../components/trainer/ScoreBreakdown';
import { ScoreWeek } from '../../components/trainer/ScoreWeek';
import { SuggestionCard } from '../../components/trainer/SuggestionCard';
import { Thinking } from '../../components/trainer/Thinking';
import { friendlyDate } from '../../lib/dates';
import { useSetLean } from '../../lib/leanDays';
import { scoreWord } from '../../lib/score';
import { accent, functional, radius, spacing } from '../../lib/theme';
import { formatTime } from '../../lib/time';
import { hasLogs, recentScores, scoreFor, type TrainerData } from '../../lib/trainer/days';
import { useConsent, useFlameAllowed } from '../../lib/trainer/access';
import { useDayEnd } from '../../lib/trainer/reviewTime';
import {
  isPast,
  reviewHome,
  useReview,
  useTrainerConnected,
  useTrainerData,
  useWriteReview,
  type Review,
} from '../../lib/trainer/trainer';
import { useNow } from '../../lib/usePlan';
import { localDateKey } from '../../lib/week';

const DAY = /^\d{4}-\d{2}-\d{2}$/;

// One day, scored and reviewed: the number, where it came from, what the
// trainer makes of it, and what to change.
export default function TrainerScreen() {
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ day?: string }>();
  const today = localDateKey(useNow());
  const day = params.day && DAY.test(params.day) && params.day <= today ? params.day : today;
  const { data, fresh } = useTrainerData();
  const { minute, over } = useDayEnd();
  const finished = isPast(day) || over;

  const score = useMemo(() => (data ? scoreFor(data, day) : null), [data, day]);
  const setLean = useSetLean();
  const week = useMemo(() => (data ? recentScores(data, today) : []), [data, today]);

  if (!data || !score) return <View style={styles.screen} />;
  return (
    <>
      <Stack.Screen
        options={{
          headerRight: () => (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="The Flame settings"
              onPress={() => router.push('/trainer/setup')}
              style={styles.gear}
            >
              <Ionicons name="settings-outline" size={22} color={functional.text} />
            </Pressable>
          ),
        }}
      />
      <ScrollView style={styles.screen} contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xxl }]}>
        <Panel style={styles.hero}>
          <ProgressRing fraction={score.score / 100} value={String(score.score)} label="of 100" size={148} strokeWidth={11} />
          <View style={styles.heroText}>
            <Text style={styles.word}>{finished ? scoreWord(score.score) : 'So far today'}</Text>
            <Text style={styles.date}>
              {finished ? friendlyDate(day, today) : minute !== null ? `Your review is ready at ${formatTime(minute % 1440)}` : 'Today'}
            </Text>
          </View>
          <ScoreWeek days={week} selected={day} today={today} onSelect={(next) => router.setParams({ day: next })} />
        </Panel>

        <ReviewPanel key={day} day={day} data={data} fresh={fresh} finished={finished} scoreNow={score.score} />

        <SectionTitle>Where your score came from</SectionTitle>
        <ScoreBreakdown score={score} />
        <Button
          label={score.lean ? 'Count everything again' : 'Make this a busy day'}
          variant="secondary"
          loading={setLean.isPending}
          onPress={() => setLean.mutate({ day, lean: !score.lean })}
        />
        <Text style={styles.stale}>
          {score.lean
            ? 'A busy day: only your workout, protein and weigh-in count.'
            : 'On a busy day only your workout, protein and weigh-in count, so the rest doesn’t cost you points.'}
        </Text>
      </ScrollView>
    </>
  );
}

interface ReviewPanelProps {
  day: string;
  data: TrainerData;
  fresh: boolean;
  finished: boolean;
  scoreNow: number;
}

function ReviewPanel({ day, data, fresh, finished, scoreNow }: ReviewPanelProps) {
  const connected = useTrainerConnected();
  const { auto } = useConsent();
  const allowed = useFlameAllowed();
  const review = useReview(day);
  const write = useWriteReview(day);
  const asked = useRef(false);
  const { mutate } = write;

  // Once the day is over the review writes itself; before that you ask for it.
  const due = auto && finished && fresh && !!connected.data && review.data === null && hasLogs(data, day);
  useEffect(() => {
    if (!due || asked.current) return;
    asked.current = true;
    mutate(data);
  }, [due, data, mutate]);

  if (connected.isPending || review.isPending) return null;
  if (!allowed) return null;
  if (!connected.data) return <ConnectCard />;

  const saved = review.data;
  const outdated = !!saved && saved.score.score !== scoreNow;
  return (
    <>
      <Panel style={styles.review}>
        {write.isPending ? (
          <Thinking label="Going through your day" />
        ) : (
          <>
            {saved ? <ReviewBody review={saved} /> : null}
            {write.isError ? <Text style={styles.summary}>{write.error.message}</Text> : null}
            {write.isError ? (
              <Button label="Try again" variant="secondary" onPress={() => mutate(data)} />
            ) : !saved ? (
              hasLogs(data, day) ? (
                <>
                  <Text style={styles.summary}>
                    {auto && !finished ? 'The Flame reviews the day once it’s over. You can also ask now.' : 'The Flame can go through this day with you.'}
                  </Text>
                  <Button label="Review my day now" icon="ask" onPress={() => mutate(data)} />
                </>
              ) : (
                <Text style={styles.summary}>Nothing is logged yet. Log a meal, water or a workout and The Flame can review it.</Text>
              )
            ) : outdated ? (
              <>
                <Text style={styles.stale}>You’ve logged more since this was written.</Text>
                <Button label="Update the review" variant="secondary" onPress={() => mutate(data)} />
              </>
            ) : null}
          </>
        )}
      </Panel>

      {saved && !write.isPending && saved.suggestions.some((s) => s.status !== 'dismissed') ? (
        <>
          <SectionTitle>Suggestions</SectionTitle>
          {saved.suggestions.map((s) => (
            <SuggestionCard key={s.id} suggestion={s} home={reviewHome(day)} />
          ))}
        </>
      ) : null}

      <View style={styles.askRow}>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push('/trainer/chat')}
          style={({ pressed }) => [styles.ask, pressed && styles.pressed]}
        >
          <Ionicons name="chatbubble-ellipses-outline" size={20} color={accent.emberBright} />
          <Text style={styles.askText}>Ask or tell The Flame</Text>
          <Ionicons name="chevron-forward" size={18} color={functional.textFaint} />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Talk to The Flame"
          onPress={() => router.push({ pathname: '/trainer/chat', params: { talk: '1' } })}
          style={({ pressed }) => [styles.mic, pressed && styles.pressed]}
        >
          <Ionicons name="mic" size={24} color={accent.onEmber} />
        </Pressable>
      </View>
    </>
  );
}

function ReviewBody({ review }: { review: Review }) {
  return (
    <>
      {review.headline ? <Text style={styles.headline}>{review.headline}</Text> : null}
      <Text style={styles.summary}>{review.summary}</Text>
      <Points title="What went well" icon="checkmark" color={accent.ember} items={review.good} />
      <Points title="What slipped" icon="remove" color={functional.textDim} items={review.slipped} />
    </>
  );
}

function Points({ title, icon, color, items }: { title: string; icon: 'checkmark' | 'remove'; color: string; items: string[] }) {
  if (!items.length) return null;
  return (
    <View style={styles.points}>
      <Text style={styles.pointsTitle}>{title}</Text>
      {items.map((item) => (
        <View key={item} style={styles.point}>
          <Ionicons name={icon} size={18} color={color} style={styles.pointIcon} />
          <Text style={styles.pointText}>{item}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: functional.background },
  content: { padding: spacing.lg, gap: spacing.md },
  gear: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  hero: { alignItems: 'center', gap: spacing.lg, paddingVertical: spacing.xl },
  heroText: { alignItems: 'center', gap: 2 },
  word: { color: functional.text, fontSize: 22, fontWeight: '800' },
  date: { color: functional.textDim, fontSize: 15 },
  review: { gap: spacing.md },
  headline: { color: functional.text, fontSize: 20, lineHeight: 26, fontWeight: '800' },
  summary: { color: functional.text, fontSize: 16, lineHeight: 24 },
  stale: { color: functional.textDim, fontSize: 14 },
  points: { gap: spacing.xs, marginTop: spacing.xs },
  pointsTitle: { color: functional.textDim, fontSize: 14, fontWeight: '600' },
  point: { flexDirection: 'row', gap: spacing.sm },
  pointIcon: { marginTop: 2 },
  pointText: { flex: 1, color: functional.text, fontSize: 16, lineHeight: 22 },
  askRow: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.sm },
  mic: { width: 54, height: 54, borderRadius: 27, alignItems: 'center', justifyContent: 'center', backgroundColor: accent.ember },
  ask: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 54,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: functional.border,
    backgroundColor: functional.raised,
  },
  askText: { flex: 1, color: functional.text, fontSize: 16, fontWeight: '600' },
  pressed: { opacity: 0.6 },
});

import { router } from 'expo-router';
import { useState } from 'react';
import { Image, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Display } from '../components/Display';
import { EmptyState } from '../components/EmptyState';
import { ExerciseCard } from '../components/ExerciseCard';
import { PrimaryButton } from '../components/onboarding/PrimaryButton';
import { WeekStrip } from '../components/WeekStrip';
import { useActiveRoutine } from '../lib/routine';
import { functional, spacing } from '../lib/theme';
import { useWeekProgress } from '../lib/useWeekProgress';
import { todayWeekday } from '../lib/week';
import { useDaySession, useWeekSets } from '../lib/workout';

// The training week: pick a day, see what's on it, and open the workout at any
// exercise. All logging happens in the workout itself.
export default function WorkoutScreen() {
  const insets = useSafeAreaInsets();
  const routineQuery = useActiveRoutine();
  const days = routineQuery.data?.days ?? [];
  const week = useWeekProgress();

  // Until a day is tapped, show whichever one is scheduled today.
  const [pickedDayId, setPickedDayId] = useState<string | null>(null);
  const day = days.find((d) => d.id === pickedDayId) ?? days.find((d) => d.weekday === todayWeekday());
  const session = useDaySession(day?.id).data;

  const weekSets = useWeekSets(day?.id).data ?? {};
  const planned = day?.exercises.reduce((sum, e) => sum + e.sets, 0) ?? 0;
  const doneThisWeek = week.days.some((d) => d.key === day?.id && d.done);
  const startedToday = (session?.sets.length ?? 0) > 0;
  const actionLabel = doneThisWeek ? 'Train this day again' : startedToday ? 'Resume workout' : 'Start workout';

  function open(exerciseRowId?: string) {
    if (!day) return;
    router.push({
      pathname: '/workout-session',
      params: exerciseRowId ? { dayId: day.id, exercise: exerciseRowId } : { dayId: day.id },
    });
  }

  if (!routineQuery.isPending && days.length === 0) {
    return (
      <View style={styles.container}>
        <EmptyState
          icon="barbell-outline"
          title="No training days yet"
          subtitle="Add the days you train and what you do on them."
          action={{ label: 'Build your routine', onPress: () => router.push('/routine') }}
        />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <WeekStrip days={week.days} selectedDay={day?.id ?? null} onSelect={setPickedDayId} />

        {day ? (
          <>
            <View style={styles.dayHeader}>
              <Display size={24} accessibilityRole="header">
                {day.focus ?? day.name}
              </Display>
              <Text style={styles.meta}>
                {day.exercises.length} exercises, {planned} sets
                {day.cardioFinisher ? `. Finish with ${day.cardioFinisher}` : ''}
              </Text>
            </View>
            {day.exercises.map((e) => (
              <ExerciseCard key={e.id} exercise={e} loggedSets={Math.min(weekSets[e.exerciseId] ?? 0, e.sets)} onPress={() => open(e.id)} />
            ))}
            {day.exercises.length === 0 ? (
              <EmptyState
                icon="barbell-outline"
                title="Nothing on this day yet"
                action={{ label: 'Add exercises', onPress: () => router.push('/routine') }}
              />
            ) : null}
          </>
        ) : (
          <View style={styles.rest}>
            <Image
              source={require('../../assets/art/sleeping-dragon.png')}
              style={styles.restArt}
              accessibilityIgnoresInvertColors
            />
            <Display size={24}>Rest day</Display>
            <Text style={styles.restText}>Nothing is planned today. Pick a day above if you want to train anyway.</Text>
          </View>
        )}
      </ScrollView>

      {day && day.exercises.length > 0 ? (
        <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, spacing.md) }]}>
          <PrimaryButton label={actionLabel} onPress={() => open()} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: functional.background },
  content: { padding: spacing.lg, paddingTop: spacing.sm, gap: 10 },
  dayHeader: { gap: 4, marginTop: spacing.md, marginBottom: spacing.xs },
  meta: { color: functional.textDim, fontSize: 15, lineHeight: 21 },
  rest: { alignItems: 'center', gap: spacing.sm, marginTop: spacing.xxl },
  restArt: { width: '100%', height: 170, resizeMode: 'contain' },
  restText: { color: functional.textDim, fontSize: 15, lineHeight: 21, textAlign: 'center', maxWidth: 300 },
  footer: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: functional.border,
  },
});

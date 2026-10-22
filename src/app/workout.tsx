import { useEffect, useState } from 'react';
import { Alert, FlatList, StyleSheet, Text, View } from 'react-native';

import { ExerciseCard, type LoggedSet } from '../components/ExerciseCard';
import { RestBanner } from '../components/RestBanner';
import { WeekStrip } from '../components/WeekStrip';
import { useProfile } from '../lib/profile';
import { useActiveRoutine, type RoutineExercise } from '../lib/routine';
import { REST_EXTEND_SECONDS, functional, spacing } from '../lib/theme';
import { formatDuration } from '../lib/time';
import { useRestTimer } from '../lib/useRestTimer';
import { useWeekProgress } from '../lib/useWeekProgress';
import { todayWeekday } from '../lib/week';
import { useDaySession, useLogSet, useUndoSet } from '../lib/workout';

const DEFAULT_BUDGET_MINUTES = 90;
const DEFAULT_REST_SECONDS = 90;

// Green-ish text while there is time, amber 15 minutes before your session
// budget, red once you pass it.
function stopwatchColor(elapsedSeconds: number, budgetMinutes: number): string {
  const minutes = elapsedSeconds / 60;
  if (minutes >= budgetMinutes) return '#DC2626';
  if (minutes >= budgetMinutes - 15) return '#D97706';
  return functional.text;
}

export default function WorkoutScreen() {
  const routine = useActiveRoutine().data;
  const week = useWeekProgress();
  const profile = useProfile().data;
  const budgetMinutes = profile?.session_minutes ?? DEFAULT_BUDGET_MINUTES;
  const defaultRestSeconds = profile?.default_rest_seconds ?? DEFAULT_REST_SECONDS;
  const rest = useRestTimer();

  // Until a day is tapped, show whichever routine day is scheduled today.
  const [pickedDayId, setPickedDayId] = useState<string | null>(null);
  const days = routine?.days ?? [];
  const day = days.find((d) => d.id === pickedDayId) ?? days.find((d) => d.weekday === todayWeekday());

  const daySession = useDaySession(day?.id);
  const session = daySession.data;
  const logSet = useLogSet();
  const undoSet = useUndoSet();

  const [weightInput, setWeightInput] = useState('');
  const [repsInput, setRepsInput] = useState('');
  const [activeExercise, setActiveExercise] = useState<string | null>(null);

  // Session stopwatch, counted from the first set logged today for this day.
  const startedAt = session ? Date.parse(session.startedAt) : null;
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (startedAt === null) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [startedAt]);
  const elapsedSeconds = startedAt === null ? 0 : Math.max(0, Math.floor((now - startedAt) / 1000));

  function selectDay(id: string) {
    setPickedDayId(id);
    setActiveExercise(null);
    setWeightInput('');
    setRepsInput('');
  }

  const loggedFor = (exerciseId: string): LoggedSet[] =>
    (session?.sets ?? [])
      .filter((s) => s.exercise_id === exerciseId)
      .map((s) => ({ id: s.id, setNumber: s.set_number, weight: s.weight ?? 0, reps: s.reps ?? 0 }));

  function completeSet(exercise: RoutineExercise) {
    if (!day) return;
    const { exerciseId, name: exerciseName } = exercise;
    const weight = parseFloat(weightInput.replace(',', '.'));
    const reps = parseInt(repsInput, 10);
    if (Number.isNaN(weight) || weight < 0 || Number.isNaN(reps) || reps < 0) {
      Alert.alert('Enter weight and reps', 'Both are needed to log a set.');
      return;
    }
    logSet.mutate(
      {
        day: { id: day.id, name: day.name },
        session,
        exerciseId,
        exerciseName,
        setNumber: loggedFor(exerciseId).length + 1,
        weight,
        reps,
      },
      {
        onSuccess: () => {
          setWeightInput('');
          setRepsInput('');
          setActiveExercise(null);

          // Rest between sets, not after the exercise's last one. The
          // exercise's own rest time wins over your profile default, and 0
          // means no rest.
          const isLastSet = loggedFor(exerciseId).length + 1 >= exercise.sets;
          const restSeconds = exercise.restSeconds ?? defaultRestSeconds;
          if (!isLastSet && restSeconds > 0) rest.start(restSeconds);
        },
        // Inputs stay filled so the same set can simply be retried.
        onError: (e) => Alert.alert("Couldn't save set", e.message),
      }
    );
  }

  function undoLast(exerciseId: string) {
    const last = loggedFor(exerciseId).at(-1);
    if (!last) return;
    undoSet.mutate(last.id, { onError: (e) => Alert.alert("Couldn't undo set", e.message) });
  }

  return (
    <View style={styles.container}>
      <WeekStrip days={week.days} selectedDay={day?.id ?? null} onSelect={selectDay} />

      {day ? (
        <View style={styles.dayHeader}>
          <Text style={styles.dayName}>{day.name}</Text>
          {day.focus ? <Text style={styles.focus}>{day.focus}</Text> : null}
          {startedAt !== null ? (
            <Text style={[styles.stopwatch, { color: stopwatchColor(elapsedSeconds, budgetMinutes) }]}>
              {formatDuration(elapsedSeconds)} / {budgetMinutes}:00
            </Text>
          ) : null}
        </View>
      ) : null}

      <RestBanner
        secondsLeft={rest.secondsLeft}
        isActive={rest.isActive}
        onSkip={rest.skip}
        onExtend={() => rest.extend(REST_EXTEND_SECONDS)}
      />

      {!routine ? <Text style={styles.message}>No active routine yet.</Text> : null}
      {routine && !day ? (
        <Text style={styles.message}>Rest day, nothing scheduled. Pick a day above to log anyway.</Text>
      ) : null}

      {day ? (
        <FlatList
          data={day.exercises}
          keyExtractor={(e) => e.id}
          contentContainerStyle={styles.list}
          keyboardShouldPersistTaps="handled"
          ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
          ListEmptyComponent={<Text style={styles.message}>No exercises on this day yet.</Text>}
          renderItem={({ item }) => (
            <ExerciseCard
              exercise={item}
              logged={loggedFor(item.exerciseId)}
              isEditing={activeExercise === item.id}
              weightInput={weightInput}
              repsInput={repsInput}
              onStartEdit={() => setActiveExercise(item.id)}
              onChangeWeight={setWeightInput}
              onChangeReps={setRepsInput}
              onCompleteSet={() => completeSet(item)}
              onUndoLast={() => undoLast(item.exerciseId)}
            />
          )}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: functional.background, padding: spacing.md },
  dayHeader: { gap: 2, marginBottom: spacing.md },
  dayName: { color: functional.text, fontSize: 22, fontWeight: '800' },
  focus: { color: functional.textDim, fontSize: 13 },
  stopwatch: { fontSize: 20, fontWeight: '800', marginTop: spacing.xs, fontVariant: ['tabular-nums'] },
  message: { marginTop: spacing.xl, color: functional.textDim, textAlign: 'center' },
  list: { paddingBottom: spacing.xxl },
});

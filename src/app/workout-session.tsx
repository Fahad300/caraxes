import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState, type ComponentRef } from 'react';
import { Alert, Keyboard, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Callout } from '../components/Callout';
import { Display } from '../components/Display';
import { ExercisePickerModal } from '../components/ExercisePickerModal';
import { PrimaryButton } from '../components/onboarding/PrimaryButton';
import { RestBanner } from '../components/RestBanner';
import { BigNumber } from '../components/session/BigNumber';
import { TechniqueModal } from '../components/TechniqueModal';
import { ExerciseHero } from '../components/session/ExerciseHero';
import { SessionClock } from '../components/session/SessionClock';
import { SessionSummary } from '../components/session/SessionSummary';
import { todayKey } from '../lib/data';
import { inlineDate } from '../lib/dates';
import { bucketOf, exerciseMeta } from '../lib/exerciseMeta';
import { selection, success } from '../lib/haptics';
import { useProfile } from '../lib/profile';
import { useActiveRoutine } from '../lib/routine';
import { REST_EXTEND_SECONDS, accent, functional, radius, spacing } from '../lib/theme';
import { useLiftTarget } from '../lib/trainer/trainer';
import { useRestTimer } from '../lib/useRestTimer';
import { localDateKey } from '../lib/week';
import {
  useDaySession,
  useFinishSession,
  useLastPerformance,
  useLogSet,
  useUndoSet,
  type LoggedSetRow,
} from '../lib/workout';

const DEFAULT_REST_SECONDS = 90;
const DEFAULT_BUDGET_MINUTES = 90;
const WEIGHT_STEP = 2.5;

interface Draft {
  weight: number;
  reps: number;
}

const kg = (weight: number | null) => (weight ? `${weight}` : '0');

// One exercise at a time: the current set's numbers are already filled in from
// last time, so most sets are a single tap on "Log set".
export default function WorkoutSessionScreen() {
  const params = useLocalSearchParams<{ dayId: string; exercise?: string }>();
  const insets = useSafeAreaInsets();
  const routine = useActiveRoutine().data;
  const profile = useProfile().data;
  const rest = useRestTimer();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);

  const day = routine?.days.find((d) => d.id === params.dayId);
  const planned = day?.exercises ?? [];

  const daySession = useDaySession(params.dayId);
  const session = daySession.data;
  const logSet = useLogSet();
  const undoSet = useUndoSet();
  const finish = useFinishSession();

  const [chosenIndex, setChosenIndex] = useState<number | null>(null);
  const [swapping, setSwapping] = useState(false);
  const [techniqueOpen, setTechniqueOpen] = useState(false);
  const [finished, setFinished] = useState(false);
  // All of these last for this workout only; the routine is never changed.
  const [swapped, setSwapped] = useState<Record<string, { exerciseId: string; name: string }>>({});
  const [extraSets, setExtraSets] = useState<Record<string, number>>({});
  const [edits, setEdits] = useState<Record<string, Record<number, Draft>>>({});
  const [pickedSet, setPickedSet] = useState<number | null>(null);

  const exercises = planned.map((e) => (swapped[e.id] ? { ...e, ...swapped[e.id] } : e));
  const setsOf = (exerciseId: string) => (session?.sets ?? []).filter((s) => s.exercise_id === exerciseId);

  // Open on the exercise that was tapped, or pick up at the first unfinished
  // one. Decided once, so logging a set never moves you on by surprise.
  if (chosenIndex === null && exercises.length > 0 && !daySession.isPending) {
    const asked = exercises.findIndex((e) => e.id === params.exercise);
    const open = exercises.findIndex((e) => setsOf(e.exerciseId).length < e.sets);
    setChosenIndex(asked >= 0 ? asked : Math.max(0, open));
  }

  const index = chosenIndex ?? 0;
  const exercise = exercises[index];
  const last = useLastPerformance(exercise?.exerciseId, session?.id).data ?? null;
  const agreed = useLiftTarget(exercise?.exerciseId, last?.loggedAt);

  if (finished && session && day) {
    return <SessionSummary session={session} dayName={day.focus ?? day.name} onDone={() => router.back()} />;
  }

  if (!day || !exercise) {
    return (
      <View style={[styles.screen, styles.center]}>
        <Text style={styles.message}>This day has no exercises yet.</Text>
        <Pressable accessibilityRole="button" onPress={() => router.back()} style={styles.textButton}>
          <Text style={styles.textButtonLabel}>Close</Text>
        </Pressable>
      </View>
    );
  }

  const meta = exerciseMeta(exercise.exerciseId, exercise.name);
  const muscles = [...new Set([...meta.primaryMuscles, ...meta.secondaryMuscles].map(bucketOf))].filter((m) => m !== null);

  const logged = setsOf(exercise.exerciseId).sort((a, b) => a.set_number - b.set_number);
  const loggedByNumber = new Map(logged.map((s) => [s.set_number, s]));
  const highestLogged = logged.at(-1)?.set_number ?? 0;
  const setCount = Math.max(exercise.sets + (extraSets[exercise.id] ?? 0), highestLogged);
  const setNumbers = Array.from({ length: setCount }, (_, i) => i + 1);
  const openSets = setNumbers.filter((n) => !loggedByNumber.has(n));
  const activeSet = pickedSet !== null && openSets.includes(pickedSet) ? pickedSet : openSets[0];

  const lastFor = (n: number) => last?.sets.find((s) => s.setNumber === n) ?? last?.sets.at(-1);

  // Last time's numbers, or the ones you accepted from your trainer, unless today has already gone heavier or lighter:
  // then the weight you just used carries on.
  function draftFor(n: number): Draft {
    const edit = edits[exercise.id]?.[n];
    if (edit) return edit;
    const before = lastFor(n);
    const latest = logged.filter((s) => s.set_number < n).at(-1);
    const changedToday = !!latest && latest.weight !== (agreed?.weight ?? lastFor(latest.set_number)?.weight);
    return {
      weight: (changedToday ? latest.weight : (agreed?.weight ?? before?.weight)) ?? 0,
      reps: agreed?.reps ?? before?.reps ?? exercise.repRangeLow,
    };
  }

  function edit(n: number, patch: Partial<Draft>) {
    setEdits((all) => ({
      ...all,
      [exercise.id]: { ...all[exercise.id], [n]: { ...draftFor(n), ...patch } },
    }));
  }

  // Every set reached the top of the range last time: the plan says add weight.
  const heaviestLast = Math.max(0, ...(last?.sets ?? []).map((s) => s.weight ?? 0));
  const readyForMore =
    !agreed &&
    !!last &&
    heaviestLast > 0 &&
    last.sets.length >= exercise.sets &&
    last.sets.every((s) => (s.reps ?? 0) >= exercise.repRangeHigh);
  const suggested = heaviestLast + WEIGHT_STEP;
  const suggestionTaken = openSets.length > 0 && openSets.every((n) => draftFor(n).weight >= suggested);

  function takeSuggestion() {
    selection();
    setEdits((all) => ({
      ...all,
      [exercise.id]: {
        ...all[exercise.id],
        ...Object.fromEntries(openSets.map((n) => [n, { weight: suggested, reps: exercise.repRangeLow }])),
      },
    }));
  }

  function goTo(next: number) {
    selection();
    Keyboard.dismiss();
    setPickedSet(null);
    setChosenIndex(next);
    scroll.current?.scrollTo({ y: 0, animated: false });
  }

  function logActive() {
    if (activeSet === undefined || !day) return;
    const draft = draftFor(activeSet);
    if (draft.reps <= 0) {
      Alert.alert('Add your reps', 'A set needs at least one rep.');
      return;
    }
    Keyboard.dismiss();
    const isLastSet = openSets.length === 1;
    logSet.mutate(
      {
        day: { id: day.id, name: day.name },
        session,
        exerciseId: exercise.exerciseId,
        exerciseName: exercise.name,
        setNumber: activeSet,
        weight: draft.weight,
        reps: draft.reps,
      },
      {
        onSuccess: () => {
          success();
          setPickedSet(null);
          const seconds = exercise.restSeconds ?? profile?.default_rest_seconds ?? DEFAULT_REST_SECONDS;
          if (isLastSet) rest.skip();
          else if (seconds > 0) rest.start(seconds);
        },
        onError: (e) => Alert.alert("Couldn't save set", e.message),
      }
    );
  }

  // Tapping a finished set opens it again with its numbers kept.
  function reopen(set: LoggedSetRow) {
    selection();
    edit(set.set_number, { weight: set.weight ?? 0, reps: set.reps ?? 0 });
    setPickedSet(set.set_number);
    undoSet.mutate(set.id, { onError: (e) => Alert.alert("Couldn't change set", e.message) });
  }

  function endWorkout() {
    if (!session || session.sets.length === 0) {
      router.back();
      return;
    }
    const save = () => {
      rest.skip();
      finish.mutate(session.id, {
        onSuccess: () => setFinished(true),
        onError: (e) => Alert.alert("Couldn't finish workout", e.message),
      });
    };
    const left = exercises.reduce((sum, e) => sum + Math.max(0, e.sets - setsOf(e.exerciseId).length), 0);
    // Web has no Alert buttons, so there it just finishes.
    if (left === 0 || Platform.OS === 'web') save();
    else
      Alert.alert('Finish now?', `${left} planned ${left === 1 ? 'set is' : 'sets are'} not logged.`, [
        { text: 'Keep training', style: 'cancel' },
        { text: 'Finish', onPress: save },
      ]);
  }

  const isLastExercise = index === exercises.length - 1;
  const allLogged = openSets.length === 0;
  const primaryLabel = !allLogged
    ? `Log set ${activeSet}`
    : isLastExercise
      ? 'Finish workout'
      : `Next: ${exercises[index + 1].name}`;

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={[styles.screen, { paddingTop: insets.top }]}
    >
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Leave workout. Your sets are saved"
          onPress={() => router.back()}
          style={styles.iconButton}
        >
          <Ionicons name="chevron-down" size={24} color={functional.text} />
        </Pressable>
        <View style={styles.headerText}>
          <Text style={styles.headerTitle}>
            Exercise {index + 1} of {exercises.length}
          </Text>
          <SessionClock
            startedAt={session?.sets.length ? session.startedAt : null}
            endedAt={session?.endedAt ?? null}
            budgetMinutes={profile?.session_minutes ?? DEFAULT_BUDGET_MINUTES}
          />
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Swap this exercise for today"
          onPress={() => setSwapping(true)}
          style={styles.iconButton}
        >
          <Ionicons name="swap-horizontal" size={22} color={functional.text} />
        </Pressable>
      </View>

      <View style={styles.segments}>
        {exercises.map((e, i) => {
          const done = Math.min(1, setsOf(e.exerciseId).length / Math.max(1, e.sets));
          return (
            <Pressable
              key={e.id}
              accessibilityRole="button"
              accessibilityLabel={`Exercise ${i + 1}, ${e.name}, ${Math.round(done * 100)} percent done`}
              accessibilityState={{ selected: i === index }}
              onPress={() => goTo(i)}
              style={styles.segment}
            >
              <View style={[styles.segmentTrack, i === index && styles.segmentCurrent]}>
                <View style={[styles.segmentFill, { width: `${done * 100}%` }]} />
              </View>
            </Pressable>
          );
        })}
      </View>

      <ScrollView
        ref={scroll}
        style={styles.flex}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      >
        <ExerciseHero key={exercise.exerciseId} images={meta.images} name={exercise.name} onPress={() => setTechniqueOpen(true)} />
        {techniqueOpen ? (
          <TechniqueModal exerciseId={exercise.exerciseId} name={exercise.name} onClose={() => setTechniqueOpen(false)} />
        ) : null}

        <View style={styles.titleBlock}>
          <Display size={23} accessibilityRole="header">
            {exercise.name}
          </Display>
          <Text style={styles.target}>
            {exercise.sets} sets of {exercise.repRangeLow}-{exercise.repRangeHigh} reps
            {exercise.perSide ? ' per side' : ''}
            {last ? `. Last trained ${inlineDate(localDateKey(new Date(last.loggedAt)), todayKey())}` : ''}
          </Text>
          {muscles.length > 0 ? (
            <View style={styles.tags}>
              {muscles.map((m, i) => (
                <View key={m} style={[styles.tag, i === 0 && styles.tagMain]}>
                  <Text style={[styles.tagText, i === 0 && styles.tagTextMain]}>{m}</Text>
                </View>
              ))}
            </View>
          ) : null}
        </View>

        {agreed && !allLogged ? (
          <Callout icon="sparkles-outline">{`Filled in from your trainer: ${agreed.weight} kg for ${agreed.reps} reps.`}</Callout>
        ) : null}

        {readyForMore && !allLogged && !suggestionTaken ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`You hit the top of the range last time. Use ${suggested} kilograms`}
            onPress={takeSuggestion}
            style={({ pressed }) => [styles.suggestion, pressed && styles.pressed]}
          >
            <Ionicons name="trending-up" size={22} color={accent.gold} />
            <Text style={styles.suggestionText}>
              You hit {exercise.repRangeHigh} reps on every set last time. Time to go heavier.
            </Text>
            <Text style={styles.suggestionAction}>Use {suggested} kg</Text>
          </Pressable>
        ) : null}

        <View style={styles.table}>
          <View style={styles.tableHead}>
            <Text style={[styles.headCell, styles.colSet]}>Set</Text>
            <Text style={[styles.headCell, styles.colLast]}>Last time</Text>
            <Text style={[styles.headCell, styles.colToday]}>Today</Text>
            <View style={styles.colCheck} />
          </View>

          {setNumbers.map((n) => {
            const done = loggedByNumber.get(n);
            const before = last?.sets.find((s) => s.setNumber === n);
            const draft = draftFor(n);
            const active = n === activeSet;
            return (
              <View key={n} style={[styles.set, active && styles.setActive]}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={
                    done
                      ? `Set ${n} done, ${kg(done.weight)} kilograms, ${done.reps} reps. Double tap to change`
                      : `Set ${n}, ${kg(draft.weight)} kilograms, ${draft.reps} reps`
                  }
                  disabled={active || undoSet.isPending || logSet.isPending}
                  onPress={() => (done ? reopen(done) : setPickedSet(n))}
                  style={styles.setRow}
                >
                  <Text style={[styles.setNumber, styles.colSet]}>{n}</Text>
                  <Text style={[styles.lastText, styles.colLast]}>
                    {before ? `${kg(before.weight)} × ${before.reps ?? 0}` : 'None'}
                  </Text>
                  <Text style={[styles.todayText, styles.colToday, !done && !active && styles.todayPending]}>
                    {active ? 'Now' : done ? `${kg(done.weight)} × ${done.reps}` : `${kg(draft.weight)} × ${draft.reps}`}
                  </Text>
                  <View style={styles.colCheck}>
                    <View style={[styles.check, done && styles.checkDone]}>
                      {done ? <Ionicons name="checkmark" size={17} color={accent.onEmber} /> : null}
                    </View>
                  </View>
                </Pressable>
                {active ? (
                  <View style={styles.editor}>
                    <BigNumber
                      key={`kg-${exercise.id}-${n}`}
                      label="kg"
                      value={draft.weight}
                      step={WEIGHT_STEP}
                      max={500}
                      decimals
                      onChange={(weight) => edit(n, { weight })}
                    />
                    <BigNumber
                      key={`reps-${exercise.id}-${n}`}
                      label="reps"
                      value={draft.reps}
                      step={1}
                      max={100}
                      onChange={(reps) => edit(n, { reps })}
                    />
                  </View>
                ) : null}
              </View>
            );
          })}
        </View>

        <View style={styles.rowActions}>
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              selection();
              setExtraSets((all) => ({ ...all, [exercise.id]: setCount + 1 - exercise.sets }));
            }}
            style={styles.textButton}
          >
            <Text style={styles.textButtonLabel}>Add a set</Text>
          </Pressable>
          {setCount > exercise.sets && setCount > highestLogged ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => setExtraSets((all) => ({ ...all, [exercise.id]: setCount - 1 - exercise.sets }))}
              style={styles.textButton}
            >
              <Text style={styles.textButtonLabel}>Remove set {setCount}</Text>
            </Pressable>
          ) : null}
          {session?.sets.length && !(isLastExercise && allLogged) ? (
            <Pressable accessibilityRole="button" onPress={endWorkout} style={[styles.textButton, styles.finishEarly]}>
              <Text style={[styles.textButtonLabel, styles.finishEarlyText]}>Finish early</Text>
            </Pressable>
          ) : null}
        </View>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, spacing.md) }]}>
        <RestBanner
          secondsLeft={rest.secondsLeft}
          totalSeconds={rest.totalSeconds}
          isActive={rest.isActive}
          onSkip={rest.skip}
          onExtend={() => rest.extend(REST_EXTEND_SECONDS)}
        />
        <View style={styles.footerRow}>
          <View style={styles.flex}>
            <PrimaryButton
              label={primaryLabel}
              loading={logSet.isPending || finish.isPending}
              onPress={!allLogged ? logActive : isLastExercise ? endWorkout : () => goTo(index + 1)}
            />
          </View>
          {!allLogged && !isLastExercise ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Skip to ${exercises[index + 1].name}`}
              onPress={() => goTo(index + 1)}
              style={({ pressed }) => [styles.next, pressed && styles.pressed]}
            >
              <Ionicons name="chevron-forward" size={24} color={functional.text} />
            </Pressable>
          ) : null}
        </View>
      </View>

      <ExercisePickerModal
        visible={swapping}
        title="Swap for today"
        onClose={() => setSwapping(false)}
        onPick={(result) => {
          setSwapped((all) => ({ ...all, [exercise.id]: { exerciseId: result.id, name: result.name } }));
          setEdits((all) => ({ ...all, [exercise.id]: {} }));
          setPickedSet(null);
          setSwapping(false);
        }}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: functional.background },
  flex: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center', gap: spacing.md },
  message: { color: functional.textDim, fontSize: 16 },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.md, paddingTop: spacing.xs },
  iconButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: functional.elevated,
  },
  headerText: { flex: 1, alignItems: 'center' },
  headerTitle: { color: functional.text, fontSize: 16, fontWeight: '700' },
  segments: { flexDirection: 'row', gap: 5, paddingHorizontal: spacing.lg },
  segment: { flex: 1, height: 44, justifyContent: 'center' },
  segmentTrack: { height: 5, borderRadius: 3, backgroundColor: functional.border, overflow: 'hidden' },
  segmentCurrent: { height: 9, borderRadius: 5, backgroundColor: '#4A4A5C' },
  segmentFill: { height: '100%', backgroundColor: accent.ember },
  content: { paddingHorizontal: spacing.lg, paddingBottom: spacing.lg, gap: spacing.md },
  titleBlock: { gap: spacing.xs },
  target: { color: functional.textDim, fontSize: 15, lineHeight: 21 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginTop: spacing.xxs },
  tag: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: radius.pill,
    backgroundColor: functional.raised,
  },
  tagMain: { backgroundColor: accent.emberLine },
  tagText: { color: functional.textDim, fontSize: 13, fontWeight: '600' },
  tagTextMain: { color: functional.text },
  suggestion: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: accent.goldWash,
    borderWidth: 1,
    borderColor: accent.goldLine,
  },
  suggestionText: { flex: 1, color: functional.text, fontSize: 14, lineHeight: 19 },
  suggestionAction: { color: accent.gold, fontSize: 15, fontWeight: '800' },
  table: {
    borderRadius: radius.xl,
    backgroundColor: functional.elevated,
    borderWidth: 1,
    borderColor: functional.border,
    overflow: 'hidden',
  },
  tableHead: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.lg, paddingTop: spacing.md },
  headCell: { color: functional.textFaint, fontSize: 13, fontWeight: '600' },
  colSet: { width: 40 },
  colLast: { flex: 1 },
  colToday: { flex: 1 },
  colCheck: { width: 32, alignItems: 'flex-end' },
  set: {},
  setActive: { backgroundColor: accent.emberWash },
  setRow: { flexDirection: 'row', alignItems: 'center', minHeight: 50, paddingHorizontal: spacing.lg },
  setNumber: { color: functional.text, fontSize: 17, fontWeight: '800', fontVariant: ['tabular-nums'] },
  lastText: { color: functional.textDim, fontSize: 16, fontVariant: ['tabular-nums'] },
  todayText: { color: functional.text, fontSize: 17, fontWeight: '700', fontVariant: ['tabular-nums'] },
  todayPending: { color: functional.textFaint, fontWeight: '500' },
  check: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#4A4A5C',
  },
  checkDone: { backgroundColor: accent.ember, borderColor: accent.ember },
  editor: { flexDirection: 'row', gap: spacing.lg, paddingHorizontal: spacing.md, paddingBottom: spacing.lg },
  rowActions: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  textButton: { minHeight: 44, paddingHorizontal: spacing.sm, justifyContent: 'center' },
  textButtonLabel: { color: accent.emberBright, fontSize: 15, fontWeight: '700' },
  finishEarly: { marginLeft: 'auto' },
  finishEarlyText: { color: functional.textDim },
  footer: {
    gap: 10,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: functional.border,
    backgroundColor: functional.background,
  },
  footerRow: { flexDirection: 'row', gap: 10 },
  next: {
    width: 54,
    height: 54,
    borderRadius: radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: functional.raised,
    borderWidth: 1,
    borderColor: functional.border,
  },
  pressed: { opacity: 0.6 },
});

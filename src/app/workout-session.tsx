import { Ionicons } from '@expo/vector-icons';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import {
  Alert,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Callout } from '../components/Callout';
import { Display } from '../components/Display';
import { ExercisePickerModal } from '../components/ExercisePickerModal';
import { PrimaryButton } from '../components/onboarding/PrimaryButton';
import { RestBanner } from '../components/RestBanner';
import { SaveNotice } from '../components/SaveNotice';
import { BigNumber } from '../components/session/BigNumber';
import { TechniqueModal } from '../components/TechniqueModal';
import { ExerciseHero } from '../components/session/ExerciseHero';
import { SessionClock } from '../components/session/SessionClock';
import { SessionSummary } from '../components/session/SessionSummary';
import { todayKey } from '../lib/data';
import { daysBetween, inlineDate } from '../lib/dates';
import { useExerciseSettings, useSaveExerciseSettings } from '../lib/exerciseSettings';
import { bucketOf, exerciseMeta } from '../lib/exerciseMeta';
import { selection, success } from '../lib/haptics';
import { useHistory } from '../lib/history';
import { count } from '../lib/measures';
import { useProfile } from '../lib/profile';
import { useActiveRoutine } from '../lib/routine';
import { REST_EXTEND_SECONDS, accent, dangerText, functional, radius, spacing } from '../lib/theme';
import { useLiftTarget } from '../lib/trainer/trainer';
import {
  adviceFor,
  doubtAbout,
  fromKg,
  nextStep,
  spokenUnit,
  stepFor,
  toKg,
  warmUpWeight,
  weightText,
} from '../lib/units';
import { useRestTimer } from '../lib/useRestTimer';
import { useUnit } from '../lib/useUnit';
import {
  WARMUP_FROM,
  useChangeSession,
  useDaySession,
  useFinishSession,
  useLastPerformance,
  useLogSet,
  useRemoveSet,
  type LoggedSetRow,
  type WorkoutDay,
} from '../lib/workout';

const DEFAULT_REST_SECONDS = 90;
const DEFAULT_BUDGET_MINUTES = 90;
const WARMUP_REST_SECONDS = 60;
const AWAKE = 'workout';
// From this text size the kg and reps boxes no longer fit side by side.
const LARGE_TEXT = 1.3;
// The rows are a table: past this the columns would run into each other.
const ROW_TEXT = 1.4;

interface Draft {
  weight: number; // in your unit
  kg?: number; // the stored weight it came from, until you change it
  reps: number;
}

// Something to be sure of before a set is saved.
interface Doubt {
  text: string;
  yes: string;
}

// One exercise at a time: the current set's numbers are already filled in from
// last time, so most sets are a single tap on "Log set".
export default function WorkoutSessionScreen() {
  const params = useLocalSearchParams<{ dayId: string; exercise?: string }>();
  const insets = useSafeAreaInsets();
  const routine = useActiveRoutine().data;
  const profile = useProfile().data;
  const unit = useUnit();
  const { fontScale } = useWindowDimensions();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);

  const day = routine?.days.find((d) => d.id === params.dayId);
  const planned = day?.exercises ?? [];

  const daySession = useDaySession(params.dayId);
  const session = daySession.data;
  const rest = useRestTimer(session);
  const logSet = useLogSet();
  const removeSet = useRemoveSet();
  const change = useChangeSession();
  const { history, isPending: historyPending } = useHistory();
  const finish = useFinishSession();

  const [chosenIndex, setChosenIndex] = useState<number | null>(null);
  const [swapping, setSwapping] = useState(false);
  const [techniqueOpen, setTechniqueOpen] = useState(false);
  const [finished, setFinished] = useState(false);
  const [edits, setEdits] = useState<Record<string, Record<number, Draft>>>({});
  const [pickedSet, setPickedSet] = useState<number | null>(null);
  const [doubt, setDoubt] = useState<Doubt | null>(null);

  // The screen stays on between sets, and may sleep again once you finish.
  useEffect(() => {
    if (finished) return;
    activateKeepAwakeAsync(AWAKE).catch(() => {});
    return () => void deactivateKeepAwake(AWAKE).catch(() => {});
  }, [finished]);

  // Both are kept with the workout and last for this one only; the routine is
  // never changed.
  const swaps = session?.swaps ?? {};
  const extraSets = session?.extraSets ?? {};
  const exercises = planned.map((e) => (swaps[e.id] ? { ...e, ...swaps[e.id] } : e));
  const allSetsOf = (exerciseId: string) => (session?.sets ?? []).filter((s) => s.exercise_id === exerciseId);
  const setsOf = (exerciseId: string) => allSetsOf(exerciseId).filter((s) => !s.warmup);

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
  const settings = useExerciseSettings(exercise?.exerciseId);
  const saveSettings = useSaveExerciseSettings(exercise?.exerciseId);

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

  const workoutDay: WorkoutDay = {
    id: day.id,
    name: day.name,
    plannedSets: planned.reduce((sum, e) => sum + e.sets, 0),
  };

  const all = allSetsOf(exercise.exerciseId).sort((a, b) => a.set_number - b.set_number);
  const logged = all.filter((s) => !s.warmup);
  const loggedByNumber = new Map(all.map((s) => [s.set_number, s]));
  const highestLogged = logged.at(-1)?.set_number ?? 0;
  const setCount = Math.max(exercise.sets + (extraSets[exercise.id] ?? 0), highestLogged);
  const warmupKey = `${exercise.id}:w`;
  const highestWarmup = Math.max(0, ...all.filter((s) => s.warmup).map((s) => s.set_number - WARMUP_FROM));
  const warmupCount = Math.max(extraSets[warmupKey] ?? 0, highestWarmup);
  const warmupNumbers = Array.from({ length: warmupCount }, (_, i) => WARMUP_FROM + i + 1);
  const workNumbers = Array.from({ length: setCount }, (_, i) => i + 1);
  // Warm-ups come first, whatever their numbers.
  const setNumbers = [...warmupNumbers, ...workNumbers];
  const openSets = setNumbers.filter((n) => !loggedByNumber.has(n));
  const openWork = openSets.filter((n) => n < WARMUP_FROM);
  const activeSet = pickedSet !== null && setNumbers.includes(pickedSet) ? pickedSet : openSets[0];
  const correcting = activeSet === undefined ? undefined : loggedByNumber.get(activeSet);
  const nameOf = (n: number) => (n > WARMUP_FROM ? `warm-up ${n - WARMUP_FROM}` : `set ${n}`);

  const isBodyweight = meta.equipment === 'body only';
  const isDumbbell = meta.equipment === 'dumbbell';
  const loadAs = settings.loadAs ?? 'hand';
  const weightLabel = !isDumbbell ? unit : loadAs === 'hand' ? `${unit}, one dumbbell` : `${unit}, both dumbbells`;
  const heaviestLast = Math.max(0, ...(last?.sets ?? []).map((s) => s.weight ?? 0));
  const step = stepFor(unit, heaviestLast, meta.equipment, settings.stepKg);
  const shown = (kg: number | null) => String(fromKg(kg ?? 0, unit));

  const lastFor = (n: number) => last?.sets.find((s) => s.setNumber === n) ?? last?.sets.at(-1);
  const fromStored = (kg: number, reps: number): Draft => ({ weight: fromKg(kg, unit), kg, reps });

  // Last time's numbers, or the ones you accepted from your trainer, unless today has already gone heavier or lighter:
  // then the weight you just used carries on.
  function draftFor(n: number): Draft {
    const edit = edits[exercise.id]?.[n];
    if (edit) return edit;
    const done = loggedByNumber.get(n);
    if (done) return fromStored(done.weight ?? 0, done.reps ?? 0);
    if (n > WARMUP_FROM) return { weight: warmUpWeight(draftFor(workNumbers[0]).weight, step), reps: exercise.repRangeHigh };
    const before = lastFor(n);
    const latest = logged.filter((s) => s.set_number < n).at(-1);
    const changedToday = !!latest && latest.weight !== (agreed?.weight ?? lastFor(latest.set_number)?.weight);
    return fromStored(
      (changedToday ? latest.weight : (agreed?.weight ?? before?.weight)) ?? 0,
      agreed?.reps ?? before?.reps ?? exercise.repRangeLow
    );
  }

  function edit(n: number, patch: Partial<Draft>) {
    setDoubt(null);
    setEdits((every) => ({
      ...every,
      [exercise.id]: { ...every[exercise.id], [n]: { ...draftFor(n), ...patch } },
    }));
  }

  function forgetEdit(n: number) {
    setEdits((every) => {
      const { [n]: _, ...others } = every[exercise.id] ?? {};
      return { ...every, [exercise.id]: others };
    });
  }

  const daysSince = last ? daysBetween(last.day, todayKey()) : 0;
  const advice = agreed
    ? null
    : adviceFor(last ? { sets: last.sets, daysAgo: daysSince } : null, { sets: exercise.sets, repHigh: exercise.repRangeHigh }, unit, step);
  const adviceTaken =
    !!advice &&
    openWork.every((n) => (advice.kind === 'heavier' ? draftFor(n).weight >= advice.weight : draftFor(n).weight <= advice.weight));

  function takeAdvice() {
    if (!advice) return;
    selection();
    setEdits((every) => ({
      ...every,
      [exercise.id]: {
        ...every[exercise.id],
        ...Object.fromEntries(
          openWork.map((n) => [
            n,
            { weight: advice.weight, reps: advice.kind === 'heavier' ? exercise.repRangeLow : draftFor(n).reps },
          ])
        ),
      },
    }));
  }

  // The first time you do a lift there is nothing to fill in.
  const needsFirstWeight = !isBodyweight && !agreed && !daySession.isPending && last === null && logged.length === 0;
  const isFirstWorkout = !historyPending && !history.sets.some((s) => s.sessionId !== session?.id);

  function goTo(next: number) {
    selection();
    Keyboard.dismiss();
    setPickedSet(null);
    setDoubt(null);
    setChosenIndex(next);
    scroll.current?.scrollTo({ y: 0, animated: false });
  }

  function logActive(sure: boolean) {
    if (activeSet === undefined) return;
    const draft = draftFor(activeSet);
    const isWarmup = activeSet > WARMUP_FROM;
    const kg = draft.kg ?? toKg(draft.weight, unit);
    if (draft.reps <= 0) {
      setDoubt({ text: 'Add your reps first. A set needs at least one.', yes: '' });
      return;
    }
    if (!sure) {
      const best = Math.max(last?.best ?? 0, ...logged.filter((s) => s.set_number !== activeSet).map((s) => s.weight ?? 0));
      const odd = doubtAbout({ kg, reps: draft.reps }, best, unit);
      if (kg === 0 && best === 0 && !isBodyweight && !isWarmup && logged.length === 0) {
        setDoubt({ text: 'No weight entered yet.', yes: 'Log it without weight' });
        return;
      }
      if (odd) {
        setDoubt({ text: odd, yes: 'Yes, log it' });
        return;
      }
    }
    setDoubt(null);
    Keyboard.dismiss();
    const setNumber = activeSet;
    const wasLogged = !!correcting;
    const edited = !!edits[exercise.id]?.[setNumber];
    logSet.mutate(
      {
        day: workoutDay,
        session,
        exerciseId: exercise.exerciseId,
        exerciseName: exercise.name,
        setNumber,
        weight: kg,
        reps: draft.reps,
        unit,
        warmup: isWarmup,
      },
      {
        onSuccess: (sessionId) => {
          success();
          setPickedSet(null);
          forgetEdit(setNumber);
          // A corrected set was rested from already.
          if (wasLogged) return;
          count(edited ? 'set:edited' : 'set:as-filled');
          const left = exercises.reduce((sum, e) => sum + Math.max(0, e.sets - setsOf(e.exerciseId).length), 0);
          const planned = exercise.restSeconds ?? profile?.default_rest_seconds ?? DEFAULT_REST_SECONDS;
          const seconds = isWarmup ? Math.min(planned, WARMUP_REST_SECONDS) : planned;
          // The way to the next exercise is rest too; only the very last set has none.
          if (!isWarmup && left <= 1 && openWork.length <= 1) void rest.skip();
          else if (seconds > 0) void rest.start(seconds, sessionId);
        },
        onError: (e) => Alert.alert("Couldn't save set", e.message),
      }
    );
  }

  // A finished set opens again with its numbers, and stays saved until you
  // save it anew.
  function pick(n: number) {
    selection();
    setDoubt(null);
    if (activeSet !== undefined && loggedByNumber.has(activeSet)) forgetEdit(activeSet);
    setPickedSet(n);
  }

  function stopCorrecting() {
    if (activeSet !== undefined) forgetEdit(activeSet);
    setDoubt(null);
    setPickedSet(null);
  }

  function removeLogged(set: LoggedSetRow) {
    stopCorrecting();
    removeSet.mutate(set.id, { onError: (e) => Alert.alert("Couldn't remove set", e.message) });
  }

  function setExtra(key: string, value: number) {
    selection();
    change.mutate(
      { day: workoutDay, session, extraSets: { ...extraSets, [key]: value } },
      { onError: (e) => Alert.alert("Couldn't change your sets", e.message) }
    );
  }

  function endWorkout() {
    if (!session || session.sets.length === 0) {
      router.back();
      return;
    }
    const save = () => {
      void rest.skip();
      finish.mutate(session.id, {
        onSuccess: () => {
          count('workout:finished');
          setFinished(true);
        },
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
  const allLogged = activeSet === undefined;
  const primaryLabel = correcting
    ? `Save ${nameOf(correcting.set_number)}`
    : activeSet !== undefined
    ? `Log ${nameOf(activeSet)}`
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
            {last ? `. Last trained ${inlineDate(last.day, todayKey())}` : ''}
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
          <Callout icon="flame-outline">{`Filled in by The Flame: ${weightText(agreed.weight, unit)} for ${agreed.reps} reps.`}</Callout>
        ) : null}

        {isFirstWorkout && !allLogged ? (
          <Callout>
            {`Your first workout. Tap the picture to see how it’s done. Set the ${unit} and reps, do the set, then tap Log. The rest timer starts by itself.`}
          </Callout>
        ) : null}

        {needsFirstWeight && !allLogged ? (
          <Callout icon="barbell-outline">
            {`First time doing this one. Start with a weight you could lift ${exercise.repRangeHigh + 3} times. It’s remembered for next time.`}
          </Callout>
        ) : null}

        {advice && openWork.length > 0 && !adviceTaken ? (
          <Pressable
            accessibilityRole="button"
            onPress={takeAdvice}
            style={({ pressed }) => [styles.suggestion, advice.kind === 'easier' && styles.suggestionEasier, pressed && styles.pressed]}
          >
            <Ionicons
              name={advice.kind === 'heavier' ? 'trending-up' : 'refresh'}
              size={22}
              color={advice.kind === 'heavier' ? accent.gold : functional.text}
            />
            <Text style={styles.suggestionText}>
              {advice.kind === 'heavier'
                ? `You hit ${exercise.repRangeHigh} reps on every set last time. Time to go heavier.`
                : `It’s been ${advice.days} days. Start a little lighter and build back up.`}
            </Text>
            <Text style={[styles.suggestionAction, advice.kind === 'easier' && styles.suggestionActionEasier]}>
              Use {advice.weight} {unit}
            </Text>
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
            const isWarmup = n > WARMUP_FROM;
            const done = loggedByNumber.get(n);
            const before = isWarmup ? undefined : last?.sets.find((s) => s.setNumber === n);
            const draft = draftFor(n);
            const active = n === activeSet;
            const label = nameOf(n);
            return (
              <View key={n} style={active && styles.setActive}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={
                    done
                      ? `${label} done, ${shown(done.weight)} ${spokenUnit(unit)}, ${done.reps} reps. Double tap to change`
                      : `${label}, ${draft.weight} ${spokenUnit(unit)}, ${draft.reps} reps`
                  }
                  disabled={active || logSet.isPending || removeSet.isPending}
                  onPress={() => pick(n)}
                  style={styles.setRow}
                >
                  <Text style={[styles.setNumber, styles.colSet, isWarmup && styles.warmup]} maxFontSizeMultiplier={ROW_TEXT}>
                    {isWarmup ? `W${n - WARMUP_FROM}` : n}
                  </Text>
                  <Text style={[styles.lastText, styles.colLast]} maxFontSizeMultiplier={ROW_TEXT}>
                    {isWarmup ? 'Warm-up' : before ? `${shown(before.weight)} × ${before.reps ?? 0}` : 'None'}
                  </Text>
                  <Text
                    style={[styles.todayText, styles.colToday, !done && !active && styles.todayPending]}
                    maxFontSizeMultiplier={ROW_TEXT}
                  >
                    {done ? `${shown(done.weight)} × ${done.reps}` : active ? 'Now' : `${draft.weight} × ${draft.reps}`}
                  </Text>
                  <View style={styles.colCheck}>
                    <View style={[styles.check, done && styles.checkDone]}>
                      {done ? <Ionicons name="checkmark" size={17} color={accent.onEmber} /> : null}
                    </View>
                  </View>
                </Pressable>
                {active ? (
                  <View style={styles.editor}>
                    <View style={[styles.numbers, fontScale >= LARGE_TEXT && styles.numbersStacked]}>
                      <BigNumber
                        key={`weight-${exercise.id}-${n}-${unit}`}
                        label={weightLabel}
                        value={draft.weight}
                        step={step}
                        max={unit === 'lb' ? 1100 : 500}
                        decimals
                        stacked={fontScale >= LARGE_TEXT}
                        onChange={(weight) => edit(n, { weight, kg: undefined })}
                      />
                      <BigNumber
                        key={`reps-${exercise.id}-${n}`}
                        label={exercise.perSide ? 'reps per side' : 'reps'}
                        value={draft.reps}
                        step={1}
                        max={100}
                        stacked={fontScale >= LARGE_TEXT}
                        onChange={(reps) => edit(n, { reps })}
                      />
                    </View>
                    <View style={styles.editorActions}>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Plus and minus change the weight by ${step} ${spokenUnit(unit)}. Double tap for another step`}
                        onPress={() => {
                          selection();
                          saveSettings.mutate({ step_kg: toKg(nextStep(unit, step), unit) });
                        }}
                        style={styles.textButton}
                      >
                        <Text style={styles.quietLabel}>
                          Steps of {step} {unit}
                        </Text>
                      </Pressable>
                      {isDumbbell ? (
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={`The weight is for ${loadAs === 'hand' ? 'one dumbbell' : 'both dumbbells'}. Double tap to change`}
                          onPress={() => {
                            selection();
                            saveSettings.mutate({ load_as: loadAs === 'hand' ? 'total' : 'hand' });
                          }}
                          style={styles.textButton}
                        >
                          <Text style={styles.quietLabel}>{loadAs === 'hand' ? 'Per dumbbell' : 'Both together'}</Text>
                        </Pressable>
                      ) : null}
                      {done ? (
                        <>
                          <Pressable accessibilityRole="button" onPress={stopCorrecting} style={styles.textButton}>
                            <Text style={styles.quietLabel}>Cancel</Text>
                          </Pressable>
                          <Pressable accessibilityRole="button" onPress={() => removeLogged(done)} style={styles.textButton}>
                            <Text style={styles.removeLabel}>Remove</Text>
                          </Pressable>
                        </>
                      ) : null}
                    </View>
                  </View>
                ) : null}
              </View>
            );
          })}
        </View>

        <View style={styles.rowActions}>
          <Pressable
            accessibilityRole="button"
            disabled={change.isPending}
            onPress={() => setExtra(exercise.id, setCount + 1 - exercise.sets)}
            style={styles.textButton}
          >
            <Text style={styles.textButtonLabel}>Add a set</Text>
          </Pressable>
          {setCount > exercise.sets && setCount > highestLogged ? (
            <Pressable
              accessibilityRole="button"
              disabled={change.isPending}
              onPress={() => setExtra(exercise.id, setCount - 1 - exercise.sets)}
              style={styles.textButton}
            >
              <Text style={styles.textButtonLabel}>Remove set {setCount}</Text>
            </Pressable>
          ) : null}
          <Pressable
            accessibilityRole="button"
            accessibilityHint="Warm-ups don’t count towards your volume or records"
            disabled={change.isPending}
            onPress={() => {
              setPickedSet(null);
              setExtra(warmupKey, warmupCount + 1);
            }}
            style={styles.textButton}
          >
            <Text style={styles.textButtonLabel}>Add a warm-up</Text>
          </Pressable>
          {warmupCount > highestWarmup ? (
            <Pressable
              accessibilityRole="button"
              disabled={change.isPending}
              onPress={() => setExtra(warmupKey, warmupCount - 1)}
              style={styles.textButton}
            >
              <Text style={styles.textButtonLabel}>Skip warm-up {warmupCount}</Text>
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
        <SaveNotice />
        {doubt ? (
          <View style={styles.doubt} accessibilityLiveRegion="assertive">
            <Text style={styles.doubtText}>{doubt.text}</Text>
            {doubt.yes ? (
              <Pressable accessibilityRole="button" onPress={() => logActive(true)} style={styles.textButton}>
                <Text style={styles.textButtonLabel}>{doubt.yes}</Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}
        <RestBanner
          secondsLeft={rest.secondsLeft}
          totalSeconds={rest.totalSeconds}
          isActive={rest.isActive}
          onSkip={() => void rest.skip()}
          onExtend={() => void rest.extend(REST_EXTEND_SECONDS)}
        />
        <View style={styles.footerRow}>
          <View style={styles.flex}>
            <PrimaryButton
              label={primaryLabel}
              loading={logSet.isPending || finish.isPending}
              onPress={!allLogged ? () => logActive(false) : isLastExercise ? endWorkout : () => goTo(index + 1)}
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
          const { [exercise.id]: _, ...others } = swaps;
          const original = planned[index].exerciseId === result.id;
          change.mutate(
            {
              day: workoutDay,
              session,
              swaps: original ? others : { ...others, [exercise.id]: { exerciseId: result.id, name: result.name } },
            },
            { onError: (e) => Alert.alert("Couldn't swap the exercise", e.message) }
          );
          setEdits((every) => ({ ...every, [exercise.id]: {} }));
          setDoubt(null);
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
  suggestionEasier: { backgroundColor: functional.raised, borderColor: functional.border },
  suggestionActionEasier: { color: accent.emberBright },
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
  colSet: { width: 44 },
  colLast: { flex: 1 },
  colToday: { flex: 1 },
  colCheck: { width: 32, alignItems: 'flex-end' },
  warmup: { color: functional.textDim },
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
  editor: { gap: spacing.xs, paddingHorizontal: spacing.md, paddingBottom: spacing.sm },
  numbers: { flexDirection: 'row', gap: spacing.lg },
  numbersStacked: { flexDirection: 'column', gap: spacing.md },
  editorActions: { flexDirection: 'row', flexWrap: 'wrap' },
  quietLabel: { color: functional.textDim, fontSize: 14, fontWeight: '600' },
  removeLabel: { color: dangerText, fontSize: 14, fontWeight: '700' },
  doubt: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: spacing.xs },
  doubtText: { flexShrink: 1, color: functional.text, fontSize: 15, lineHeight: 21, paddingVertical: spacing.xs },
  rowActions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: spacing.xs },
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

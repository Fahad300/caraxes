import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Button } from '../components/Button';
import { Chip } from '../components/Chip';
import { EmptyState } from '../components/EmptyState';
import { ExercisePickerModal } from '../components/ExercisePickerModal';
import { MoveButton } from '../components/MoveButton';
import { Stepper } from '../components/Stepper';
import { TechniqueThumb } from '../components/TechniqueThumb';
import { TextField } from '../components/TextField';
import type { ExercisePhase } from '../lib/program';
import {
  PHASES,
  WEEKDAY_SHORT,
  useAddDay,
  useAddRoutineExercise,
  useActiveRoutine,
  useDeleteDay,
  useRemoveRoutineExercise,
  useReorderRoutineExercises,
  useUpdateDay,
  useUpdateRoutineExercise,
  type RoutineDay,
  type RoutineExercise,
} from '../lib/routine';
import { dangerText, functional, radius, spacing } from '../lib/theme';
import { FLAME_ROOM } from '../lib/trainer/flame';

export default function RoutineScreen() {
  const routine = useActiveRoutine();
  const addDay = useAddDay();

  if (routine.isLoading) return null;

  if (!routine.data) {
    return (
      <View style={styles.screen}>
        <EmptyState icon="barbell-outline" title="No routine yet" subtitle="Finish onboarding to get a starting routine." />
      </View>
    );
  }

  const { id: routineId, days } = routine.data;

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      automaticallyAdjustKeyboardInsets
      keyboardShouldPersistTaps="handled"
    >
      {days.map((day) => (
        <DayCard key={day.id} day={day} />
      ))}

      <Button
        label="Add day"
        icon="add"
        variant="secondary"
        onPress={() =>
          addDay.mutate({
            routineId,
            sortOrder: days.length + 1,
            weekday: null,
          })
        }
        loading={addDay.isPending}
      />
    </ScrollView>
  );
}

function DayCard({ day }: { day: RoutineDay }) {
  const updateDay = useUpdateDay();
  const deleteDay = useDeleteDay();
  const reorder = useReorderRoutineExercises();
  const addExercise = useAddRoutineExercise();
  const [pickerOpen, setPickerOpen] = useState(false);

  function confirmDelete() {
    Alert.alert('Remove this day?', `"${day.name}" and its exercises will be removed from the routine.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: () => deleteDay.mutate(day.id) },
    ]);
  }

  function move(exerciseId: string, delta: number) {
    const ids = day.exercises.map((e) => e.id);
    const index = ids.indexOf(exerciseId);
    const next = index + delta;
    if (next < 0 || next >= ids.length) return;
    [ids[index], ids[next]] = [ids[next], ids[index]];
    reorder.mutate(ids);
  }

  return (
    <View style={styles.card}>
      <View style={styles.dayHeaderRow}>
        <TextField
          label="Day name"
          value={day.name}
          onChangeText={(name) => updateDay.mutate({ dayId: day.id, patch: { name } })}
        />
      </View>

      <Text style={styles.label}>Scheduled on</Text>
      <View style={styles.weekdayRow}>
        {WEEKDAY_SHORT.map((label, i) => {
          const weekday = i + 1;
          const selected = day.weekday === weekday;
          return (
            <Chip
              key={label}
              label={label}
              selected={selected}
              onPress={() => updateDay.mutate({ dayId: day.id, patch: { weekday: selected ? null : weekday } })}
            />
          );
        })}
      </View>

      <TextField
        label="Focus (optional)"
        value={day.focus ?? ''}
        onChangeText={(focus) => updateDay.mutate({ dayId: day.id, patch: { focus: focus || null } })}
        placeholder="e.g. Chest, back, delts"
      />

      <View style={styles.exerciseList}>
        {day.exercises.length === 0 ? (
          <Text style={styles.emptyExercises}>No exercises yet.</Text>
        ) : (
          day.exercises.map((exercise, index) => (
            <ExerciseRow
              key={exercise.id}
              exercise={exercise}
              isFirst={index === 0}
              isLast={index === day.exercises.length - 1}
              onMoveUp={() => move(exercise.id, -1)}
              onMoveDown={() => move(exercise.id, 1)}
            />
          ))
        )}
      </View>

      <View style={styles.dayActions}>
        <Button
          label="Add exercise"
          icon="add"
          variant="secondary"
          onPress={() => setPickerOpen(true)}
          loading={addExercise.isPending}
        />
        <Pressable accessibilityRole="button" onPress={confirmDelete} style={styles.deleteDay} hitSlop={8}>
          <Text style={styles.deleteDayText}>Remove day</Text>
        </Pressable>
      </View>

      <ExercisePickerModal
        visible={pickerOpen}
        onClose={() => setPickerOpen(false)}
        onPick={(result) => {
          addExercise.mutate({
            dayId: day.id,
            exerciseId: result.id,
            sortOrder: day.exercises.length + 1,
            phase: 'accessory',
          });
          setPickerOpen(false);
        }}
      />
    </View>
  );
}

function ExerciseRow({
  exercise,
  isFirst,
  isLast,
  onMoveUp,
  onMoveDown,
}: {
  exercise: RoutineExercise;
  isFirst: boolean;
  isLast: boolean;
  onMoveUp: () => void;
  onMoveDown: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const update = useUpdateRoutineExercise();
  const remove = useRemoveRoutineExercise();

  function confirmRemove() {
    Alert.alert('Remove exercise?', `"${exercise.name}" will be removed from this day.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: () => remove.mutate(exercise.id) },
    ]);
  }

  return (
    <View style={styles.exerciseRow}>
      <View style={styles.exerciseSummary}>
        <TechniqueThumb exerciseId={exercise.exerciseId} name={exercise.name} uri={exercise.imageUrl} />
        <Pressable
          accessibilityRole="button"
          onPress={() => setExpanded((v) => !v)}
          accessibilityState={{ expanded }}
          style={styles.exerciseToggle}
        >
          <View style={styles.exerciseInfo}>
            <Text style={styles.exerciseName}>{exercise.name}</Text>
            <Text style={styles.exerciseMeta}>
              {exercise.sets} sets of {exercise.repRangeLow}-{exercise.repRangeHigh}
              {exercise.perSide ? ' per side' : ''}
            </Text>
          </View>
          <Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} size={18} color={functional.textFaint} />
        </Pressable>
      </View>

      {expanded ? (
        <View style={styles.exerciseEdit}>
          <View style={styles.exerciseControls}>
            <MoveButton direction="up" disabled={isFirst} onPress={onMoveUp} />
            <MoveButton direction="down" disabled={isLast} onPress={onMoveDown} />
          </View>
          <Stepper
            label="Sets"
            value={exercise.sets}
            min={1}
            max={10}
            onChange={(target_sets) => update.mutate({ id: exercise.id, patch: { target_sets } })}
          />
          <Stepper
            label="Reps from"
            value={exercise.repRangeLow}
            min={1}
            max={30}
            onChange={(rep_low) => update.mutate({ id: exercise.id, patch: { rep_low } })}
          />
          <Stepper
            label="Reps to"
            value={exercise.repRangeHigh}
            min={1}
            max={30}
            onChange={(rep_high) => update.mutate({ id: exercise.id, patch: { rep_high } })}
          />
          <Stepper
            label="Rest, seconds"
            value={exercise.restSeconds ?? 90}
            min={0}
            max={300}
            step={15}
            onChange={(rest_seconds) => update.mutate({ id: exercise.id, patch: { rest_seconds } })}
          />
          <Text style={styles.label}>Type of exercise</Text>
          <View style={styles.weekdayRow}>
            {PHASES.map((phase) => (
              <Chip
                key={phase}
                label={phase[0].toUpperCase() + phase.slice(1)}
                selected={exercise.phase === phase}
                onPress={() => update.mutate({ id: exercise.id, patch: { phase: phase as ExercisePhase } })}
              />
            ))}
          </View>
          <Pressable accessibilityRole="button" onPress={confirmRemove} style={styles.removeExercise} hitSlop={8}>
            <Text style={styles.deleteDayText}>Remove exercise</Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: functional.background },
  content: { padding: spacing.md, gap: spacing.md, paddingBottom: FLAME_ROOM + spacing.xxl },
  card: {
    backgroundColor: functional.elevated,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: functional.border,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  dayHeaderRow: { gap: spacing.sm },
  label: { color: functional.textDim, fontSize: 13, fontWeight: '600', marginTop: spacing.xs },
  weekdayRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  exerciseList: { gap: spacing.sm, marginTop: spacing.sm },
  emptyExercises: { color: functional.textFaint, fontSize: 15 },
  exerciseRow: {
    backgroundColor: functional.background,
    borderRadius: radius.lg,
    padding: spacing.sm,
  },
  exerciseSummary: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  exerciseToggle: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 88 },
  exerciseInfo: { flex: 1 },
  exerciseName: { color: functional.text, fontSize: 16, fontWeight: '700' },
  exerciseMeta: { color: functional.textDim, fontSize: 14, marginTop: 2 },
  exerciseControls: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.xs },
  exerciseEdit: { marginTop: spacing.sm, gap: spacing.xs },
  removeExercise: { alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center' },
  dayActions: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: spacing.sm },
  deleteDay: { minHeight: 44, justifyContent: 'center', paddingHorizontal: spacing.sm },
  deleteDayText: { color: dangerText, fontSize: 15, fontWeight: '600' },
});

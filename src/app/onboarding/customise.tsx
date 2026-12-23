import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '../../components/Button';
import { ExercisePickerModal } from '../../components/ExercisePickerModal';
import { MoveButton } from '../../components/MoveButton';
import { Panel } from '../../components/Panel';
import { StepLayout } from '../../components/StepLayout';
import { Stepper } from '../../components/Stepper';
import { TechniqueThumb } from '../../components/TechniqueThumb';
import { TextField } from '../../components/TextField';
import { exerciseMeta } from '../../lib/exerciseMeta';
import { selection } from '../../lib/haptics';
import { useOnboarding } from '../../lib/onboarding';
import { WEEKDAY_LONG, WEEKDAY_SHORT } from '../../lib/routine';
import { addDay, moveDay, newKey, type SplitDay, type SplitExercise } from '../../lib/splits';
import { accent, dangerText, functional, radius, spacing } from '../../lib/theme';

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

// Step 5 of 7. The chosen split, day by day. Everything is optional: Continue
// keeps the plan as it stands.
export default function CustomiseStep() {
  const { draft, update } = useOnboarding();
  const days = draft.splitDays;
  const [openDay, setOpenDay] = useState<string | null>(null);
  const [pickingFor, setPickingFor] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  function setDays(next: SplitDay[]) {
    setError(null);
    update({ splitDays: next });
  }

  const patchDay = (key: string, patch: Partial<SplitDay>) =>
    setDays(days.map((d) => (d.key === key ? { ...d, ...patch } : d)));

  function next() {
    if (days.length === 0) return setError('Add at least one training day.');
    if (days.some((d) => !d.name.trim())) return setError('Give every day a name.');
    router.push('/onboarding/targets');
  }

  return (
    <StepLayout
      step={5}
      total={7}
      title="Make it yours"
      subtitle="Tap a day to rename it, move it or change its exercises. Or continue with it as it is."
      error={error}
      onNext={next}
    >
      <View style={styles.days}>
        {days.map((day) => (
          <DayEditor
            key={day.key}
            day={day}
            open={openDay === day.key}
            onToggle={() => {
              selection();
              setOpenDay(openDay === day.key ? null : day.key);
            }}
            onPatch={(patch) => patchDay(day.key, patch)}
            onWeekday={(weekday) => {
              selection();
              setDays(moveDay(days, day.key, weekday));
            }}
            onAdd={() => setPickingFor(day.key)}
            onRemove={() => setDays(days.filter((d) => d.key !== day.key))}
          />
        ))}
      </View>

      {days.length < 7 ? (
        <Button
          label="Add a training day"
          icon="add"
          variant="secondary"
          onPress={() => {
            const next = addDay(days);
            setDays(next);
            setOpenDay(next.find((d) => days.every((old) => old.key !== d.key))?.key ?? null);
          }}
        />
      ) : null}

      <ExercisePickerModal
        visible={pickingFor !== null}
        onClose={() => setPickingFor(null)}
        onPick={(picked) => {
          const day = days.find((d) => d.key === pickingFor);
          setPickingFor(null);
          if (!day) return;
          if (day.exercises.some((e) => e.name === picked.name)) {
            setError(`${picked.name} is already on ${day.name}.`);
            return;
          }
          patchDay(day.key, {
            exercises: [
              ...day.exercises,
              { key: newKey(), name: picked.name, phase: 'accessory', sets: 3, repLow: 8, repHigh: 12, perSide: false },
            ],
          });
        }}
      />
    </StepLayout>
  );
}

interface DayEditorProps {
  day: SplitDay;
  open: boolean;
  onToggle: () => void;
  onPatch: (patch: Partial<SplitDay>) => void;
  onWeekday: (weekday: number) => void;
  onAdd: () => void;
  onRemove: () => void;
}

function DayEditor({ day, open, onToggle, onPatch, onWeekday, onAdd, onRemove }: DayEditorProps) {
  const [openExercise, setOpenExercise] = useState<string | null>(null);
  const sets = day.exercises.reduce((sum, e) => sum + e.sets, 0);

  const setExercises = (exercises: SplitExercise[]) => onPatch({ exercises });

  function move(index: number, by: 1 | -1) {
    const next = [...day.exercises];
    [next[index], next[index + by]] = [next[index + by], next[index]];
    setExercises(next);
  }

  const weekday = day.weekday ? WEEKDAY_LONG[day.weekday - 1] : 'Any day';
  return (
    <Panel style={[styles.day, open && styles.dayOpen]}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={`${weekday}, ${day.focus ?? day.name}. ${plural(day.exercises.length, 'exercise')}`}
        onPress={onToggle}
        style={styles.dayHeader}
      >
        <Text style={styles.weekday}>{day.weekday ? WEEKDAY_SHORT[day.weekday - 1] : 'Any'}</Text>
        <View style={styles.flex}>
          <Text style={styles.dayName} numberOfLines={open ? undefined : 1}>
            {day.focus ?? (day.name.trim() || 'Unnamed day')}
          </Text>
          <Text style={styles.meta}>
            {day.exercises.length === 0
              ? 'No exercises yet'
              : `${plural(day.exercises.length, 'exercise')}, ${plural(sets, 'set')}`}
          </Text>
        </View>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={20} color={functional.textFaint} />
      </Pressable>

      {open ? (
        <View style={styles.dayBody}>
          <TextField
            label="Name"
            value={day.focus ?? day.name}
            // A day that came with a focus shows it as its title, so that is
            // the text being edited.
            onChangeText={(text) => onPatch(day.focus !== null ? { name: text, focus: null } : { name: text })}
            placeholder="e.g. Push"
            returnKeyType="done"
          />

          <View style={styles.field}>
            <Text style={styles.label}>Day of the week</Text>
            <View style={styles.weekdays} accessibilityRole="radiogroup">
              {WEEKDAY_SHORT.map((label, i) => {
                const on = day.weekday === i + 1;
                return (
                  <Pressable
                    key={label}
                    accessibilityRole="radio"
                    accessibilityLabel={WEEKDAY_LONG[i]}
                    accessibilityState={{ selected: on, checked: on }}
                    onPress={() => onWeekday(i + 1)}
                    style={[styles.weekdayCell, on && styles.weekdayOn]}
                  >
                    <Text style={[styles.weekdayText, on && styles.weekdayTextOn]}>{label}</Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          {day.exercises.length > 0 ? (
            <View>
              {day.exercises.map((e, i) => (
                <ExerciseEditor
                  key={e.key}
                  exercise={e}
                  first={i === 0}
                  last={i === day.exercises.length - 1}
                  open={openExercise === e.key}
                  onToggle={() => {
                    selection();
                    setOpenExercise(openExercise === e.key ? null : e.key);
                  }}
                  onPatch={(patch) => setExercises(day.exercises.map((x) => (x.key === e.key ? { ...x, ...patch } : x)))}
                  onMove={(by) => move(i, by)}
                  onRemove={() => setExercises(day.exercises.filter((x) => x.key !== e.key))}
                />
              ))}
            </View>
          ) : (
            <Text style={styles.meta}>Add exercises now, or later from your routine.</Text>
          )}

          <Button label="Add exercise" icon="add" variant="secondary" onPress={onAdd} />
          <Pressable accessibilityRole="button" onPress={onRemove} style={styles.remove}>
            <Text style={styles.removeText}>Remove this day</Text>
          </Pressable>
        </View>
      ) : null}
    </Panel>
  );
}

interface ExerciseEditorProps {
  exercise: SplitExercise;
  first: boolean;
  last: boolean;
  open: boolean;
  onToggle: () => void;
  onPatch: (patch: Partial<SplitExercise>) => void;
  onMove: (by: 1 | -1) => void;
  onRemove: () => void;
}

function ExerciseEditor({ exercise, first, last, open, onToggle, onPatch, onMove, onRemove }: ExerciseEditorProps) {
  return (
    <View style={[styles.exercise, !first && styles.exerciseLine]}>
      <View style={styles.exerciseHeader}>
        <TechniqueThumb exerciseId={null} name={exercise.name} uri={exerciseMeta(null, exercise.name).images[0]} size={76} />
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: open }}
          onPress={onToggle}
          style={styles.exerciseToggle}
        >
          <View style={styles.flex}>
            <Text style={styles.exerciseName}>{exercise.name}</Text>
            <Text style={styles.meta}>
              {plural(exercise.sets, 'set')} of {exercise.repLow}-{exercise.repHigh}
              {exercise.perSide ? ' per side' : ''}
            </Text>
          </View>
          <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={18} color={functional.textFaint} />
        </Pressable>
      </View>
      {open ? (
        <View style={styles.exerciseBody}>
          <Stepper label="Sets" value={exercise.sets} min={1} max={10} onChange={(sets) => onPatch({ sets })} />
          <Stepper label="Reps from" value={exercise.repLow} min={1} max={exercise.repHigh} onChange={(repLow) => onPatch({ repLow })} />
          <Stepper label="Reps to" value={exercise.repHigh} min={exercise.repLow} max={30} onChange={(repHigh) => onPatch({ repHigh })} />
          <View style={styles.moves}>
            <MoveButton direction="up" disabled={first} onPress={() => onMove(-1)} />
            <MoveButton direction="down" disabled={last} onPress={() => onMove(1)} />
          </View>
          <Pressable accessibilityRole="button" onPress={onRemove} style={styles.remove}>
            <Text style={styles.removeText}>Remove exercise</Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  days: { gap: spacing.sm },
  day: { padding: 0 },
  dayOpen: { borderColor: accent.emberLine },
  dayHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 72, paddingHorizontal: spacing.lg, paddingVertical: spacing.md },
  weekday: { width: 40, color: accent.emberBright, fontSize: 16, fontWeight: '800' },
  dayName: { color: functional.text, fontSize: 17, fontWeight: '700' },
  meta: { color: functional.textDim, fontSize: 14, marginTop: 2 },
  dayBody: { gap: spacing.lg, paddingHorizontal: spacing.lg, paddingBottom: spacing.sm },
  field: { gap: spacing.xs },
  label: { color: functional.textDim, fontSize: 13, fontWeight: '600' },
  weekdays: { flexDirection: 'row', gap: 4 },
  weekdayCell: {
    flex: 1,
    height: 46,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.md,
    backgroundColor: functional.raised,
    borderWidth: 1,
    borderColor: functional.border,
  },
  weekdayOn: { backgroundColor: accent.ember, borderColor: accent.ember },
  weekdayText: { color: functional.textDim, fontSize: 13, fontWeight: '600' },
  weekdayTextOn: { color: accent.onEmber, fontWeight: '800' },
  exercise: { paddingVertical: spacing.sm },
  exerciseLine: { borderTopWidth: 1, borderTopColor: functional.border },
  exerciseHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  exerciseToggle: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 76 },
  exerciseName: { color: functional.text, fontSize: 16, fontWeight: '600' },
  exerciseBody: { gap: spacing.sm, paddingTop: spacing.md },
  moves: { flexDirection: 'row', gap: spacing.sm },
  remove: { minHeight: 44, alignSelf: 'flex-start', justifyContent: 'center' },
  removeText: { color: dangerText, fontSize: 15, fontWeight: '600' },
});

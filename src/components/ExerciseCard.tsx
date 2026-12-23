import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { RoutineExercise } from '../lib/routine';
import { accent, functional, radius, spacing } from '../lib/theme';
import { TechniqueThumb } from './TechniqueThumb';

interface Props {
  exercise: RoutineExercise;
  loggedSets: number;
  onPress: () => void;
}

// One planned exercise on the day's list. The picture shows the technique; the
// rest opens the workout there.
export function ExerciseCard({ exercise, loggedSets, onPress }: Props) {
  const done = loggedSets >= exercise.sets;
  return (
    <View style={styles.card}>
      <TechniqueThumb exerciseId={exercise.exerciseId} name={exercise.name} uri={exercise.imageUrl} size={96} />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${exercise.name}, ${loggedSets} of ${exercise.sets} sets done`}
        onPress={onPress}
        style={({ pressed }) => [styles.open, pressed && styles.pressed]}
      >
        <View style={styles.text}>
          <Text style={styles.name} numberOfLines={2}>
            {exercise.name}
          </Text>
          <Text style={styles.meta}>
            {exercise.sets} sets of {exercise.repRangeLow}-{exercise.repRangeHigh}
            {exercise.perSide ? ' per side' : ''}
          </Text>
        </View>
        {done ? (
          <Ionicons name="checkmark-circle" size={28} color={accent.ember} />
        ) : (
          <Text style={[styles.count, loggedSets > 0 && styles.countStarted]}>
            {loggedSets}/{exercise.sets}
          </Text>
        )}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: 10,
    paddingRight: spacing.lg,
    borderRadius: radius.xl,
    backgroundColor: functional.elevated,
    borderWidth: 1,
    borderColor: functional.border,
  },
  open: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 96 },
  pressed: { opacity: 0.6 },
  text: { flex: 1, gap: 2 },
  name: { color: functional.text, fontSize: 16, fontWeight: '700' },
  meta: { color: functional.textDim, fontSize: 14 },
  count: { color: functional.textFaint, fontSize: 17, fontWeight: '800', fontVariant: ['tabular-nums'] },
  countStarted: { color: accent.emberBright },
});

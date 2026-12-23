import { router, useLocalSearchParams } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DayPlan } from '../../components/DayPlan';
import { Display } from '../../components/Display';
import { ExerciseLibrary } from '../../components/ExerciseLibrary';
import { Segments } from '../../components/Segments';
import { TrainingWeek } from '../../components/TrainingWeek';
import { accent, functional, spacing } from '../../lib/theme';

const VIEWS = [
  { value: 'day', label: 'My day' },
  { value: 'training', label: 'Training' },
  { value: 'exercises', label: 'Exercises' },
] as const;
type RoutineView = (typeof VIEWS)[number]['value'];

// Your routine: today by the clock, the training week, and every exercise.
// The view is part of the address, so other screens can open the right one.
export default function RoutineTab() {
  const insets = useSafeAreaInsets();
  const { show } = useLocalSearchParams<{ show?: string }>();
  const view: RoutineView = VIEWS.find((v) => v.value === show)?.value ?? 'day';

  return (
    <View style={[styles.screen, { paddingTop: insets.top + spacing.sm }]}>
      <View style={styles.top}>
        <View style={styles.titleRow}>
          <Display size={26} accessibilityRole="header">
            Routine
          </Display>
          {view === 'training' ? (
            <Pressable accessibilityRole="button" onPress={() => router.push('/routine')} style={styles.edit}>
              <Text style={styles.editText}>Edit split</Text>
            </Pressable>
          ) : null}
        </View>
        <Segments options={VIEWS} value={view} onChange={(value) => router.setParams({ show: value })} />
      </View>
      {view === 'day' ? (
        <DayPlan bottomInset={0} />
      ) : view === 'training' ? (
        <TrainingWeek bottomInset={0} />
      ) : (
        <ExerciseLibrary />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: functional.background },
  top: { paddingHorizontal: spacing.lg, paddingBottom: spacing.md, gap: spacing.sm },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44 },
  edit: { minHeight: 44, justifyContent: 'center', paddingLeft: spacing.md },
  editText: { color: accent.emberBright, fontSize: 16, fontWeight: '700' },
});

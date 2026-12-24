import { Ionicons } from '@expo/vector-icons';
import { Modal, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { exerciseMeta } from '../lib/exerciseMeta';
import { functional, radius, spacing } from '../lib/theme';
import { Display } from './Display';
import { ExerciseClip } from './session/ExerciseClip';
import { MuscleTags, TechniqueSteps } from './TechniqueSteps';

interface Props {
  exerciseId: string | null;
  name: string;
  onClose: () => void;
}

// How to do one exercise: the movement, large, then its steps. Opens over
// whatever you were doing, so a workout or setup stays where it was.
export function TechniqueModal({ exerciseId, name, onClose }: Props) {
  const insets = useSafeAreaInsets();
  const meta = exerciseMeta(exerciseId, name);
  return (
    <Modal visible animationType="slide" onRequestClose={onClose} presentationStyle="pageSheet">
      <View style={[styles.screen, { paddingTop: Platform.OS === 'ios' ? spacing.lg : insets.top + spacing.md }]}>
        <View style={styles.header}>
          <Display size={22} style={styles.title} accessibilityRole="header">
            {name}
          </Display>
          <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} style={styles.close}>
            <Ionicons name="close" size={22} color={functional.text} />
          </Pressable>
        </View>
        <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xxl }]}>
          <ExerciseClip clip={meta.clip} images={meta.images} name={name} />
          <MuscleTags meta={meta} />
          <TechniqueSteps meta={meta} />
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: functional.background },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.md,
  },
  title: { flex: 1 },
  close: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
    backgroundColor: functional.raised,
  },
  content: { paddingHorizontal: spacing.lg, gap: spacing.lg },
});

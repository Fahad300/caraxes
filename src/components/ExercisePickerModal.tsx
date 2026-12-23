import { useState } from 'react';
import { FlatList, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { MUSCLE_GROUPS, useExerciseSearch, type ExerciseResult } from '../lib/routine';
import { accent, functional, radius, spacing } from '../lib/theme';
import { Chip } from './Chip';
import { Display } from './Display';
import { TechniqueThumb } from './TechniqueThumb';

interface Props {
  visible: boolean;
  title?: string;
  onClose: () => void;
  onPick: (exercise: ExerciseResult) => void;
}

// Search-and-pick sheet over the exercise catalog (plus your own custom
// exercises). Shared by the routine editor and the workout's swap action.
export function ExercisePickerModal({ visible, title = 'Add exercise', onClose, onPick }: Props) {
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState('');
  const [muscle, setMuscle] = useState<string | null>(null);
  const results = useExerciseSearch(query, muscle);

  function pick(exercise: ExerciseResult) {
    onPick(exercise);
    setQuery('');
    setMuscle(null);
  }

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose} presentationStyle="pageSheet">
      <View style={[styles.screen, { paddingTop: Platform.OS === 'ios' ? spacing.lg : insets.top + spacing.md }]}>
        <View style={styles.header}>
          <Display size={20}>{title}</Display>
          <Pressable accessibilityRole="button" onPress={onClose} style={styles.closeButton}>
            <Text style={styles.close}>Cancel</Text>
          </Pressable>
        </View>

        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Search exercises"
          accessibilityLabel="Search exercises"
          placeholderTextColor={functional.textFaint}
          style={styles.input}
          autoCorrect={false}
        />

        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipRow} contentContainerStyle={styles.chips}>
          {MUSCLE_GROUPS.map((item) => (
            <Chip
              key={item}
              label={item[0].toUpperCase() + item.slice(1)}
              selected={muscle === item}
              onPress={() => setMuscle(muscle === item ? null : item)}
            />
          ))}
        </ScrollView>

        <FlatList
          data={results.data ?? []}
          keyExtractor={(e) => e.id}
          contentContainerStyle={styles.list}
          keyboardShouldPersistTaps="handled"
          ListEmptyComponent={
            results.isLoading ? undefined : (
              <Text style={styles.empty}>
                {query.trim().length >= 2 || muscle ? 'No matches.' : 'Search by name or pick a muscle group.'}
              </Text>
            )
          }
          renderItem={({ item }) => (
            <View style={styles.row}>
              <TechniqueThumb exerciseId={item.id} name={item.name} uri={item.imageUrl} />
              <Pressable accessibilityRole="button" onPress={() => pick(item)} style={styles.rowText}>
                <Text style={styles.rowName}>{item.name}</Text>
                <Text style={styles.rowMeta}>
                  {[item.primary_muscles?.[0], item.equipment].filter(Boolean).join(', ')}
                </Text>
              </Pressable>
            </View>
          )}
        />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: functional.background, paddingHorizontal: spacing.lg },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  closeButton: { minHeight: 44, justifyContent: 'center' },
  close: { color: accent.emberBright, fontSize: 16, fontWeight: '700' },
  input: {
    minHeight: 50,
    backgroundColor: functional.elevated,
    borderWidth: 1,
    borderColor: functional.border,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 4,
    color: functional.text,
    fontSize: 16,
    marginBottom: spacing.sm,
  },
  chipRow: { flexGrow: 0 },
  chips: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingBottom: spacing.sm },
  list: { paddingBottom: spacing.xxl },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.sm },
  rowText: { flex: 1, minHeight: 88, justifyContent: 'center' },
  rowName: { color: functional.text, fontSize: 16, fontWeight: '600' },
  rowMeta: { color: functional.textDim, fontSize: 14, marginTop: 2, textTransform: 'capitalize' },
  empty: { color: functional.textDim, textAlign: 'center', marginTop: spacing.xl },
});

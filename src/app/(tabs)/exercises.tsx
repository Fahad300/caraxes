import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Chip } from '../../components/Chip';
import { Display } from '../../components/Display';
import { EmptyState } from '../../components/EmptyState';
import { ExerciseThumb } from '../../components/ExerciseThumb';
import { EXERCISE_IMAGE_BASE, exerciseMeta } from '../../lib/exerciseMeta';
import { useHistory } from '../../lib/history';
import { CATALOG_EXERCISES } from '../../lib/local/catalog';
import { useActiveRoutine } from '../../lib/routine';
import { personalRecords } from '../../lib/stats';
import { accent, functional, radius, spacing } from '../../lib/theme';

const FILTERS = ['All', 'Push', 'Pull', 'Legs', 'Core', 'Stretch'] as const;
type Filter = (typeof FILTERS)[number];

const MUSCLES: Record<'Push' | 'Pull' | 'Legs' | 'Core', string[]> = {
  Push: ['chest', 'shoulders', 'triceps'],
  Pull: ['lats', 'middle back', 'lower back', 'traps', 'biceps', 'forearms'],
  Legs: ['quadriceps', 'hamstrings', 'glutes', 'calves', 'abductors', 'adductors'],
  Core: ['abdominals'],
};

interface Item {
  id: string;
  name: string;
  image: string | null;
  muscle: string;
  equipment: string | null;
  stretch: boolean;
  search: string;
}

const CATALOG: Item[] = CATALOG_EXERCISES.map((e) => {
  const muscle = (e.primary_muscles?.[0] ?? '') as string;
  return {
    id: e.id,
    name: e.name,
    image: e.images?.[0] ? `${EXERCISE_IMAGE_BASE}${e.images[0]}` : null,
    muscle,
    equipment: e.equipment,
    stretch: e.category === 'stretching',
    search: `${e.name} ${(e.primary_muscles ?? []).join(' ')} ${e.equipment ?? ''}`.toLowerCase(),
  };
}).sort((a, b) => a.name.localeCompare(b.name));

const STRETCH_COUNT = CATALOG.filter((e) => e.stretch).length;

const matches = (item: Item, words: string[], filter: Filter) =>
  words.every((w) => item.search.includes(w)) &&
  (filter === 'All' || (filter === 'Stretch' ? item.stretch : !item.stretch && MUSCLES[filter].includes(item.muscle)));

const capital = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);

type Row = { kind: 'title'; key: string; title: string } | { kind: 'item'; key: string; item: Item };

// Every movement in the app: the ones you actually train first, then the rest
// of the library.
export default function ExercisesTab() {
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('All');
  const routine = useActiveRoutine().data;
  const { history } = useHistory();

  const best = useMemo(
    () => new Map(personalRecords(history.sets).map((r) => [r.exerciseKey, r])),
    [history.sets]
  );

  const mine = useMemo(() => {
    const byId = new Map<string, Item>();
    for (const day of routine?.days ?? []) {
      for (const e of day.exercises) {
        if (byId.has(e.exerciseId)) continue;
        const meta = exerciseMeta(e.exerciseId, e.name);
        byId.set(e.exerciseId, {
          id: e.exerciseId,
          name: e.name,
          image: e.imageUrl,
          muscle: meta.primaryMuscles[0] ?? '',
          equipment: meta.equipment,
          stretch: false,
          search: `${e.name} ${meta.primaryMuscles.join(' ')} ${meta.equipment ?? ''}`.toLowerCase(),
        });
      }
    }
    return [...byId.values()];
  }, [routine]);

  const rows = useMemo<Row[]>(() => {
    const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const mineIds = new Set(mine.map((m) => m.id));
    const yours = mine.filter((e) => matches(e, words, filter));
    const library = CATALOG.filter((e) => !mineIds.has(e.id) && matches(e, words, filter));
    const section = (title: string, items: Item[]): Row[] =>
      items.length === 0
        ? []
        : [{ kind: 'title', key: title, title }, ...items.map((item): Row => ({ kind: 'item', key: item.id, item }))];
    return [...section('In your routine', yours), ...section('Library', library)];
  }, [filter, mine, query]);

  const browsing = query.trim() === '' && filter === 'All';

  return (
    <View style={[styles.screen, { paddingTop: insets.top + spacing.sm }]}>
      <View style={styles.top}>
        <Display size={26} accessibilityRole="header">
          Exercises
        </Display>
        <View style={styles.search}>
          <Ionicons name="search" size={20} color={functional.textFaint} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Name, muscle or equipment"
            placeholderTextColor={functional.textFaint}
            accessibilityLabel="Search exercises"
            autoCorrect={false}
            autoCapitalize="none"
            returnKeyType="search"
            clearButtonMode="while-editing"
            selectionColor={accent.ember}
            style={styles.input}
          />
        </View>
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.filterRow}
        contentContainerStyle={styles.filters}
        keyboardShouldPersistTaps="handled"
      >
        {FILTERS.map((f) => (
          <Chip key={f} label={f} selected={filter === f} onPress={() => setFilter(f)} />
        ))}
      </ScrollView>

      <FlatList
        // A new list per filter, so it always opens at the top.
        key={filter}
        data={rows}
        keyExtractor={(r) => r.key}
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        initialNumToRender={12}
        ListHeaderComponent={
          browsing ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Rest and recovery, ${STRETCH_COUNT} stretches`}
              onPress={() => setFilter('Stretch')}
              style={({ pressed }) => [styles.recovery, pressed && styles.pressed]}
            >
              <Image
                source={require('../../../assets/art/sleeping-dragon.png')}
                style={styles.recoveryArt}
                accessibilityIgnoresInvertColors
              />
              <LinearGradient
                colors={[functional.elevated, functional.elevated, 'rgba(21,21,28,0)']}
                locations={[0, 0.28, 0.75]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={StyleSheet.absoluteFill}
              />
              <Text style={styles.recoveryTitle}>Rest and recovery</Text>
              <Text style={styles.recoveryText}>{STRETCH_COUNT} stretches</Text>
            </Pressable>
          ) : undefined
        }
        ListEmptyComponent={
          <EmptyState icon="search-outline" title="No exercises found" subtitle="Try a muscle, like “chest”, or fewer words." />
        }
        renderItem={({ item: row }) => {
          if (row.kind === 'title') return <Text style={styles.section}>{row.title}</Text>;
          const { item } = row;
          const record = best.get(item.id);
          return (
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push({ pathname: '/exercise', params: { id: item.id, name: item.name } })}
              style={({ pressed }) => [styles.row, pressed && styles.pressed]}
            >
              <ExerciseThumb uri={item.image} />
              <View style={styles.rowText}>
                <Text style={styles.name} numberOfLines={2}>
                  {item.name}
                </Text>
                <Text style={styles.meta} numberOfLines={1}>
                  {capital([item.muscle, item.equipment].filter(Boolean).join(', ')) || 'Your own exercise'}
                </Text>
              </View>
              {record ? (
                <View style={styles.best}>
                  <Text style={styles.bestValue}>{record.weight > 0 ? `${record.weight} kg` : `${record.reps} reps`}</Text>
                  <Text style={styles.bestLabel}>best</Text>
                </View>
              ) : (
                <Ionicons name="chevron-forward" size={18} color={functional.textFaint} />
              )}
            </Pressable>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: functional.background },
  top: { paddingHorizontal: spacing.lg, gap: spacing.md },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 50,
    paddingHorizontal: 14,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: functional.border,
    backgroundColor: functional.elevated,
  },
  input: { flex: 1, minWidth: 0, minHeight: 48, color: functional.text, fontSize: 16 },
  filterRow: { flexGrow: 0 },
  filters: { gap: spacing.sm, paddingHorizontal: spacing.lg, paddingVertical: spacing.md },
  list: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xxl + 16 },
  recovery: {
    height: 104,
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: functional.border,
    backgroundColor: functional.elevated,
    overflow: 'hidden',
  },
  recoveryArt: { position: 'absolute', right: -16, bottom: -6, width: 246, height: 112, resizeMode: 'contain' },
  recoveryTitle: { color: functional.text, fontSize: 17, fontWeight: '700' },
  recoveryText: { color: functional.textDim, fontSize: 14, marginTop: 2 },
  section: { color: functional.text, fontSize: 18, fontWeight: '800', marginTop: spacing.xl, marginBottom: spacing.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 74, paddingVertical: 6 },
  pressed: { opacity: 0.6 },
  rowText: { flex: 1, gap: 2 },
  name: { color: functional.text, fontSize: 16, fontWeight: '700' },
  meta: { color: functional.textDim, fontSize: 14 },
  best: { alignItems: 'flex-end' },
  bestValue: { color: accent.gold, fontSize: 16, fontWeight: '800', fontVariant: ['tabular-nums'] },
  bestLabel: { color: functional.textDim, fontSize: 12 },
});

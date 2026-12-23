import { StyleSheet, Text, View } from 'react-native';

import type { ExerciseMeta } from '../lib/exerciseMeta';
import { accent, functional, radius, spacing } from '../lib/theme';
import { SectionTitle } from './SectionTitle';

const capital = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);

// What a movement trains, main muscles first, and what it needs.
export function MuscleTags({ meta }: { meta: ExerciseMeta }) {
  return (
    <View style={styles.tags}>
      {meta.primaryMuscles.map((m) => (
        <Text key={m} style={[styles.tag, styles.tagMain]}>
          {capital(m)}
        </Text>
      ))}
      {meta.secondaryMuscles.map((m) => (
        <Text key={m} style={styles.tag}>
          {capital(m)}
        </Text>
      ))}
      {meta.equipment ? <Text style={styles.tag}>{capital(meta.equipment)}</Text> : null}
    </View>
  );
}

// The technique, one numbered step at a time.
export function TechniqueSteps({ meta }: { meta: ExerciseMeta }) {
  if (meta.instructions.length === 0) {
    return <Text style={styles.none}>There are no technique steps for this exercise.</Text>;
  }
  return (
    <View style={styles.steps}>
      <SectionTitle>Technique and form</SectionTitle>
      {meta.instructions.map((step, i) => (
        <View key={i} style={styles.step}>
          <Text style={styles.number}>{i + 1}</Text>
          <Text style={styles.text}>{step}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  tag: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radius.pill,
    overflow: 'hidden',
    backgroundColor: functional.raised,
    color: functional.textDim,
    fontSize: 14,
    fontWeight: '600',
  },
  tagMain: { backgroundColor: accent.emberLine, color: functional.text },
  steps: { gap: spacing.md },
  step: { flexDirection: 'row', gap: spacing.md },
  number: { width: 20, color: accent.emberBright, fontSize: 16, lineHeight: 24, fontWeight: '800', fontVariant: ['tabular-nums'] },
  text: { flex: 1, color: functional.text, fontSize: 16, lineHeight: 24 },
  none: { color: functional.textDim, fontSize: 16, lineHeight: 24 },
});

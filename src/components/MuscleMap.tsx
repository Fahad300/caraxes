import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { MUSCLE_BUCKETS, type MuscleBucket } from '../lib/exerciseMeta';
import { functional, spacing } from '../lib/theme';
import { BodyFigure } from './BodyFigure';
import { ProgressBar } from './ProgressBar';

// Sets a muscle needs in a week to be shown at full heat.
const FULL_SETS = 12;

// The artwork's muscles that belong to each of the app's groups.
const ARTWORK: Record<MuscleBucket, string[]> = {
  Chest: ['chest'],
  Back: ['upper-back', 'lower-back', 'trapezius'],
  Shoulders: ['deltoids'],
  Arms: ['biceps', 'triceps', 'forearm'],
  Core: ['abs', 'obliques'],
  Quads: ['quadriceps', 'adductors'],
  Hamstrings: ['hamstring'],
  Glutes: ['gluteal'],
  Calves: ['calves'],
};

interface Props {
  load: Record<string, number>;
  sex: 'male' | 'female';
}

// Which muscles the last seven days actually trained, front and back.
export function MuscleMap({ load, sex }: Props) {
  const [width, setWidth] = useState(0);
  const figure = Math.min(170, (width - spacing.lg) / 2);

  const heat: Record<string, number> = {};
  for (const m of MUSCLE_BUCKETS) for (const part of ARTWORK[m]) heat[part] = (load[m] ?? 0) / FULL_SETS;

  return (
    <View style={styles.wrap} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {width > 0 ? (
        <View style={styles.figures} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {(['front', 'back'] as const).map((side) => (
            <View key={side} style={styles.figure}>
              <BodyFigure sex={sex} side={side} heat={heat} width={figure} />
              <Text style={styles.side}>{side === 'front' ? 'Front' : 'Back'}</Text>
            </View>
          ))}
        </View>
      ) : null}
      <View style={styles.list}>
        {MUSCLE_BUCKETS.map((m) => {
          const sets = load[m] ?? 0;
          return (
            <View key={m} style={styles.item} accessible accessibilityLabel={`${m}: ${sets} sets`}>
              <View style={styles.itemText}>
                <Text style={[styles.name, sets === 0 && styles.idle]}>{m}</Text>
                <Text style={[styles.sets, sets === 0 && styles.idle]}>{sets}</Text>
              </View>
              <ProgressBar height={4} fraction={sets / FULL_SETS} />
            </View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.lg },
  figures: { flexDirection: 'row', justifyContent: 'space-evenly' },
  figure: { alignItems: 'center', gap: spacing.sm },
  side: { color: functional.textFaint, fontSize: 13, fontWeight: '600' },
  list: { flexDirection: 'row', flexWrap: 'wrap', columnGap: spacing.lg, rowGap: spacing.md },
  item: { flexGrow: 1, flexBasis: '28%', gap: 5 },
  itemText: { flexDirection: 'row', justifyContent: 'space-between' },
  name: { color: functional.text, fontSize: 14, fontWeight: '600' },
  sets: { color: functional.text, fontSize: 14, fontWeight: '800', fontVariant: ['tabular-nums'] },
  idle: { color: functional.textFaint },
});

import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { longDate } from '../../lib/dates';
import { signed, type JourneyEntry } from '../../lib/journey';
import { accent, functional, spacing } from '../../lib/theme';
import { fromKg } from '../../lib/units';
import { useUnit } from '../../lib/useUnit';
import { Panel } from '../Panel';
import { measures } from './Compare';
import { Photo } from './Photo';

interface Props {
  entry: JourneyEntry;
  first: JourneyEntry; // the start of the journey
  onOpenPhotos: () => void;
}

// One step of the journey: the photo, the numbers and what you wrote.
export function EntryCard({ entry, first, onOpenPhotos }: Props) {
  const unit = useUnit();
  const isStart = entry.id === first.id;
  const change = [
    entry.kg !== null && first.kg !== null ? signed(fromKg(entry.kg - first.kg, unit), unit) : null,
    entry.waist_cm !== null && first.waist_cm !== null ? `waist ${signed(entry.waist_cm - first.waist_cm, 'cm').toLowerCase()}` : null,
  ].filter((c) => c !== null);
  const numbers = measures(entry, unit);

  return (
    <Panel style={styles.card}>
      {entry.photos.length > 0 ? (
        <Pressable accessibilityRole="button" accessibilityLabel={`Open photos from ${longDate(entry.day)}`} onPress={onOpenPhotos}>
          <Photo name={entry.photos[0]} style={styles.photo} />
          {entry.photos.length > 1 ? (
            <View style={styles.count}>
              <Ionicons name="images" size={12} color={functional.text} />
              <Text style={styles.countText}>{entry.photos.length}</Text>
            </View>
          ) : null}
        </Pressable>
      ) : null}
      <Pressable
        accessibilityRole="button"
        accessibilityHint="Opens this entry to change it"
        onPress={() => router.push({ pathname: '/journey/entry', params: { id: entry.id } })}
        style={({ pressed }) => [styles.text, pressed && styles.pressed]}
      >
        <View style={styles.titleRow}>
          <Text style={styles.date}>{longDate(entry.day)}</Text>
          <Ionicons name="chevron-forward" size={18} color={functional.textFaint} />
        </View>
        {numbers ? <Text style={styles.numbers}>{numbers[0].toUpperCase() + numbers.slice(1)}</Text> : null}
        {isStart ? (
          <Text style={styles.start}>Where it started</Text>
        ) : change.length > 0 ? (
          <Text style={styles.change}>Since the start: {change.join(', ')}</Text>
        ) : null}
        {entry.note ? <Text style={styles.note}>{entry.note}</Text> : null}
      </Pressable>
    </Panel>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', gap: spacing.md, padding: spacing.md },
  photo: { width: 108, height: 144 },
  count: {
    position: 'absolute',
    right: spacing.xs,
    bottom: spacing.xs,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: 'rgba(11,11,15,0.75)',
  },
  countText: { color: functional.text, fontSize: 13, fontWeight: '700' },
  text: { flex: 1, minHeight: 44, gap: 4 },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  date: { flex: 1, color: functional.text, fontSize: 16, fontWeight: '700' },
  numbers: { color: functional.text, fontSize: 15, fontVariant: ['tabular-nums'] },
  start: { color: accent.emberBright, fontSize: 14, fontWeight: '600' },
  change: { color: functional.textDim, fontSize: 14, lineHeight: 20, fontVariant: ['tabular-nums'] },
  note: { color: functional.textDim, fontSize: 15, lineHeight: 21 },
  pressed: { opacity: 0.6 },
});

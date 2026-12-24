import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { daysBetween } from '../../lib/dates';
import { defaultPair, signed, timeSpan } from '../../lib/journey';
import { useJourney } from '../../lib/useJourney';
import { accent, functional, spacing } from '../../lib/theme';
import { fromKg } from '../../lib/units';
import { useUnit } from '../../lib/useUnit';
import { Panel } from '../Panel';
import { SectionTitle } from '../SectionTitle';
import { Photo } from './Photo';

// The way into your journey from Profile: the first and latest photo.
export function JourneyCard() {
  const { entries } = useJourney();
  const unit = useUnit();
  const pair = defaultPair(entries);
  const single = entries.find((e) => e.photos.length > 0);
  const photos = pair ? [pair.before.photos[0], pair.after.photos[0]] : single ? [single.photos[0]] : [];

  let line = 'Add a photo with your weight and waist, from today or from months ago.';
  if (pair) {
    const weight = pair.before.kg !== null && pair.after.kg !== null ? `${signed(fromKg(pair.after.kg - pair.before.kg, unit), unit)} in ` : '';
    line = `${weight}${timeSpan(daysBetween(pair.before.day, pair.after.day))}`;
  } else if (entries.length > 0) {
    line = 'Add another photo to see the two side by side.';
  }

  return (
    <Panel style={styles.card} onPress={() => router.push('/journey')} accessibilityLabel={`Your journey. ${line}`}>
      <SectionTitle right={<Ionicons name="chevron-forward" size={18} color={functional.textFaint} />}>Your journey</SectionTitle>
      <View style={styles.row}>
        {photos.length > 0 ? (
          photos.map((name) => <Photo key={name} name={name} style={styles.photo} />)
        ) : (
          <View style={styles.icon}>
            <Ionicons name="images-outline" size={24} color={accent.emberBright} />
          </View>
        )}
        <Text style={[styles.line, !!pair && styles.result]}>{line}</Text>
      </View>
    </Panel>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  photo: { width: 72, height: 96 },
  icon: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: accent.emberWash,
  },
  line: { flex: 1, color: functional.textDim, fontSize: 15, lineHeight: 21, marginLeft: spacing.xs },
  result: { color: functional.text, fontSize: 18, lineHeight: 25, fontWeight: '700', fontVariant: ['tabular-nums'] },
});

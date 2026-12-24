import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { daysBetween, shortDate } from '../../lib/dates';
import { selection } from '../../lib/haptics';
import { defaultPair, signed, timeSpan, type JourneyEntry } from '../../lib/journey';
import { accent, functional, radius, spacing } from '../../lib/theme';
import { bodyWeight, fromKg, type Unit } from '../../lib/units';
import { useUnit } from '../../lib/useUnit';
import { Panel } from '../Panel';
import { SectionTitle } from '../SectionTitle';
import { Photo } from './Photo';

type Side = 'before' | 'after';

export const monthYear = (day: string) => `${shortDate(day)} ${day.slice(0, 4)}`;

// Two days side by side and what changed between them. Starts on your first
// and latest photos; tap a side, then a day below, to compare others.
export function Compare({ entries }: { entries: JourneyEntry[] }) {
  const [picked, setPicked] = useState<Record<Side, string | null>>({ before: null, after: null });
  const [side, setSide] = useState<Side>('before');

  const unit = useUnit();
  const pair = defaultPair(entries);
  if (!pair) return null;
  const pictured = entries.filter((e) => e.photos.length > 0);
  const find = (id: string | null) => pictured.find((e) => e.id === id);
  const chosen = { before: find(picked.before) ?? pair.before, after: find(picked.after) ?? pair.after };
  // Whatever was tapped, the earlier day is what the later one is measured from.
  const [from, to] = chosen.before.day <= chosen.after.day ? [chosen.before, chosen.after] : [chosen.after, chosen.before];
  const choosable = pictured.length > 2;

  const changes = [
    from.kg !== null && to.kg !== null ? { label: 'Weight', value: signed(fromKg(to.kg - from.kg, unit), unit) } : null,
    from.waist_cm !== null && to.waist_cm !== null ? { label: 'Waist', value: signed(to.waist_cm - from.waist_cm, 'cm') } : null,
    { label: 'Time', value: timeSpan(daysBetween(from.day, to.day)) },
  ].filter((c) => c !== null);

  return (
    <Panel style={styles.card}>
      <SectionTitle>Then and now</SectionTitle>
      <View style={styles.pair}>
        {(['before', 'after'] as const).map((s) => {
          const entry = chosen[s];
          const on = choosable && side === s;
          return (
            <Pressable
              key={s}
              disabled={!choosable}
              accessibilityRole={choosable ? 'button' : 'image'}
              accessibilityState={choosable ? { selected: on } : undefined}
              accessibilityLabel={`${s === 'before' ? 'Left' : 'Right'} photo, ${monthYear(entry.day)}`}
              onPress={() => {
                selection();
                setSide(s);
              }}
              style={styles.half}
            >
              <Photo name={entry.photos[0]} style={[styles.big, on && styles.bigOn]} />
              <Text style={styles.date}>{monthYear(entry.day)}</Text>
              <Text style={styles.measures}>{measures(entry, unit) || ' '}</Text>
            </Pressable>
          );
        })}
      </View>

      {choosable ? (
        <View style={styles.choose}>
          <Text style={styles.hint}>Tap a photo above, then the day to show there.</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.strip}>
            {[...pictured].reverse().map((e) => {
              const on = chosen[side].id === e.id;
              return (
                <Pressable
                  key={e.id}
                  accessibilityRole="button"
                  accessibilityState={{ selected: on }}
                  accessibilityLabel={`Show ${monthYear(e.day)}`}
                  onPress={() => {
                    selection();
                    setPicked((p) => ({ ...p, [side]: e.id }));
                  }}
                  style={styles.thumbWrap}
                >
                  <Photo name={e.photos[0]} style={[styles.thumb, on && styles.bigOn]} />
                  <Text style={[styles.thumbText, on && styles.thumbTextOn]}>{shortDate(e.day)}</Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      ) : null}

      <View style={styles.changes}>
        {changes.map((c) => (
          <View key={c.label} style={styles.change} accessible accessibilityLabel={`${c.label}: ${c.value}`}>
            <Text style={styles.changeValue}>{c.value}</Text>
            <Text style={styles.changeLabel}>{c.label}</Text>
          </View>
        ))}
      </View>
    </Panel>
  );
}

// "94.0 kg, waist 98 cm"
export function measures(entry: Pick<JourneyEntry, 'kg' | 'waist_cm'>, unit: Unit): string {
  const parts = [];
  if (entry.kg !== null) parts.push(`${bodyWeight(entry.kg, unit)} ${unit}`);
  if (entry.waist_cm !== null) parts.push(`waist ${Number(entry.waist_cm.toFixed(1))} cm`);
  return parts.join(', ');
}

const styles = StyleSheet.create({
  card: { gap: spacing.md },
  pair: { flexDirection: 'row', gap: spacing.sm },
  half: { flex: 1, gap: spacing.xxs },
  big: { width: '100%', aspectRatio: 3 / 4, borderWidth: 2, borderColor: 'transparent', marginBottom: spacing.xs },
  bigOn: { borderColor: accent.ember },
  date: { color: functional.text, fontSize: 15, fontWeight: '700' },
  measures: { color: functional.textDim, fontSize: 14, fontVariant: ['tabular-nums'] },
  choose: { gap: spacing.sm },
  hint: { color: functional.textDim, fontSize: 14 },
  strip: { gap: spacing.sm },
  thumbWrap: { alignItems: 'center', gap: spacing.xxs },
  thumb: { width: 54, height: 72, borderRadius: radius.md, borderWidth: 2, borderColor: 'transparent' },
  thumbText: { color: functional.textDim, fontSize: 13 },
  thumbTextOn: { color: functional.text, fontWeight: '700' },
  changes: { flexDirection: 'row', borderTopWidth: 1, borderTopColor: functional.border, paddingTop: spacing.md, gap: spacing.md },
  change: { flex: 1, gap: 1 },
  changeValue: { color: functional.text, fontSize: 18, fontWeight: '800', fontVariant: ['tabular-nums'] },
  changeLabel: { color: functional.textDim, fontSize: 14 },
});

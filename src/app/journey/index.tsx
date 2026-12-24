import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';

import { LineChart } from '../../components/Charts';
import { EmptyState } from '../../components/EmptyState';
import { Compare } from '../../components/journey/Compare';
import { EntryCard } from '../../components/journey/EntryCard';
import { PhotoViewer } from '../../components/journey/PhotoViewer';
import { PrimaryButton } from '../../components/onboarding/PrimaryButton';
import { Panel } from '../../components/Panel';
import { SectionTitle } from '../../components/SectionTitle';
import { longDate } from '../../lib/dates';
import type { JourneyEntry } from '../../lib/journey';
import { functional, spacing } from '../../lib/theme';
import { FLAME_ROOM } from '../../lib/trainer/flame';
import { useJourney } from '../../lib/useJourney';

// Every step from the first photo to now, newest first.
export default function JourneyScreen() {
  const { entries, isPending } = useJourney();
  const [viewing, setViewing] = useState<JourneyEntry | null>(null);

  const waist = useMemo(
    () => [...entries].reverse().flatMap((e) => (e.waist_cm === null ? [] : [{ dateKey: e.day, value: e.waist_cm }])),
    [entries]
  );

  return (
    <>
      <FlatList
        style={styles.screen}
        contentContainerStyle={styles.list}
        data={entries}
        keyExtractor={(e) => e.id}
        ListHeaderComponent={
          <View style={styles.header}>
            <Compare entries={entries} />
            <PrimaryButton label="Add to your journey" onPress={() => router.push('/journey/entry')} />
            {waist.length > 1 ? (
              <Panel style={styles.card}>
                <SectionTitle>Waist</SectionTitle>
                <LineChart points={waist} format={(v) => `${v.toFixed(1)} cm`} description="Waist" />
              </Panel>
            ) : null}
            {entries.length > 0 ? <SectionTitle>Every step</SectionTitle> : null}
          </View>
        }
        ListEmptyComponent={
          isPending ? undefined : (
            <EmptyState
              icon="images-outline"
              title="Start with where you began"
              subtitle="Pick an old photo, set its date, and add your weight and waist from then if you remember them."
            />
          )
        }
        renderItem={({ item }) => (
          <EntryCard entry={item} first={entries[entries.length - 1]} onOpenPhotos={() => setViewing(item)} />
        )}
        ListFooterComponent={
          <Text style={styles.private}>
            Your photos are never uploaded, and The Flame never sees them. If your iPhone backs up to iCloud, they are in that
            backup. Deleting the app deletes them, so keep the originals or make a backup under Your data.
          </Text>
        }
      />
      {viewing ? <PhotoViewer photos={viewing.photos} title={longDate(viewing.day)} onClose={() => setViewing(null)} /> : null}
    </>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: functional.background },
  list: { padding: spacing.lg, paddingBottom: FLAME_ROOM + spacing.xxl, gap: spacing.sm },
  header: { gap: spacing.lg, marginBottom: spacing.xs },
  card: { gap: spacing.md },
  private: { color: functional.textFaint, fontSize: 14, lineHeight: 20, marginTop: spacing.lg },
});

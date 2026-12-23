import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BadgeTile } from '../components/BadgeTile';
import { ProgressBar } from '../components/ProgressBar';
import { SectionTitle } from '../components/SectionTitle';
import { BADGE_GROUPS, isEarned } from '../lib/badges';
import { functional, spacing } from '../lib/theme';
import { FLAME_ROOM } from '../lib/trainer/flame';
import { useBadges } from '../lib/useBadges';

// The whole collection, group by group.
export default function BadgesScreen() {
  const insets = useSafeAreaInsets();
  const all = useBadges();
  const earned = all.filter(isEarned).length;

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + FLAME_ROOM }]}
    >
      <View style={styles.summary}>
        <Text style={styles.count}>
          {earned}
          <Text style={styles.of}> of {all.length} earned</Text>
        </Text>
        <ProgressBar fraction={earned / all.length} label="Badges earned" />
      </View>

      {BADGE_GROUPS.map((group) => {
        const mine = all.filter((b) => b.group === group);
        return (
          <View key={group} style={styles.group}>
            <SectionTitle
              right={
                <Text style={styles.groupCount}>
                  {mine.filter(isEarned).length} of {mine.length}
                </Text>
              }
            >
              {group}
            </SectionTitle>
            <View style={styles.tiles}>
              {mine.map((b) => (
                <BadgeTile key={b.id} badge={b} />
              ))}
            </View>
          </View>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: functional.background },
  content: { paddingHorizontal: spacing.lg, gap: spacing.xxl },
  summary: { gap: spacing.md },
  count: { color: functional.text, fontSize: 40, fontWeight: '800', letterSpacing: -0.5, fontVariant: ['tabular-nums'] },
  of: { color: functional.textDim, fontSize: 17, fontWeight: '600', letterSpacing: 0 },
  group: { gap: spacing.md },
  groupCount: { color: functional.textDim, fontSize: 15, fontWeight: '700', fontVariant: ['tabular-nums'] },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 10 },
});

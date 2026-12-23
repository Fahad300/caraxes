import { StyleSheet, Text, View } from 'react-native';

import type { DayScore } from '../../lib/score';
import { functional, spacing } from '../../lib/theme';
import { Panel } from '../Panel';
import { ProgressBar } from '../ProgressBar';

// Where each point came from.
export function ScoreBreakdown({ score }: { score: DayScore }) {
  return (
    <Panel style={styles.card}>
      {score.parts.map((p) => (
        <View key={p.key} style={styles.part} accessible accessibilityLabel={`${p.label}: ${p.points} of ${p.max} points. ${p.note}`}>
          <View style={styles.row}>
            <Text style={styles.label}>{p.label}</Text>
            <Text style={styles.points}>
              {p.points}
              <Text style={styles.max}> of {p.max}</Text>
            </Text>
          </View>
          <ProgressBar height={6} fraction={p.max ? p.points / p.max : 0} />
          <Text style={styles.note}>{p.note}</Text>
        </View>
      ))}
      {score.restDay ? <Text style={styles.note}>Rest day, so training isn’t counted.</Text> : null}
    </Panel>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.lg },
  part: { gap: spacing.xs },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  label: { color: functional.text, fontSize: 16, fontWeight: '700' },
  points: { color: functional.text, fontSize: 16, fontWeight: '800', fontVariant: ['tabular-nums'] },
  max: { color: functional.textDim, fontSize: 14, fontWeight: '600' },
  note: { color: functional.textDim, fontSize: 14 },
});

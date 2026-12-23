import { StyleSheet, Text, View } from 'react-native';

import { functional, spacing } from '../../lib/theme';
import { FlameFace } from './FlameFace';

export function Thinking({ label }: { label: string }) {
  return (
    <View style={styles.row} accessibilityLiveRegion="polite">
      <FlameFace width={33} busy />
      <Text style={styles.text}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 44 },
  text: { flex: 1, color: functional.textDim, fontSize: 15 },
});

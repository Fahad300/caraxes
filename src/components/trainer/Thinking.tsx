import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { accent, functional, spacing } from '../../lib/theme';

export function Thinking({ label }: { label: string }) {
  return (
    <View style={styles.row} accessibilityLiveRegion="polite">
      <ActivityIndicator color={accent.ember} />
      <Text style={styles.text}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 44 },
  text: { flex: 1, color: functional.textDim, fontSize: 15 },
});

import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { functional, spacing } from '../lib/theme';

export function SectionTitle({ children, right }: { children: string; right?: ReactNode }) {
  return (
    <View style={styles.row}>
      <Text style={styles.text} accessibilityRole="header">
        {children}
      </Text>
      {right}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md },
  text: { color: functional.text, fontSize: 18, fontWeight: '800' },
});

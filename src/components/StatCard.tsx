import { Ionicons } from '@expo/vector-icons';
import type { ReactNode } from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { accent, functional, spacing } from '../lib/theme';
import { Panel } from './Panel';

interface Props {
  title: string;
  value: string;
  unit?: string;
  caption?: string;
  icon?: keyof typeof Ionicons.glyphMap;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
}

// One number that matters today. Becomes a button when it has an onPress
// (navigates to the screen that owns the data).
export function StatCard({ title, value, unit, caption, icon, onPress, style, children }: Props) {
  return (
    <Panel
      onPress={onPress}
      accessibilityLabel={`${title}: ${value}${unit ? ` ${unit}` : ''}${caption ? `, ${caption}` : ''}`}
      style={[styles.card, style]}
    >
      <View style={styles.titleRow}>
        <Text style={styles.title}>{title}</Text>
        {icon ? <Ionicons name={icon} size={20} color={accent.emberBright} /> : null}
      </View>
      <Text style={styles.value} numberOfLines={1} adjustsFontSizeToFit>
        {value}
        {unit ? <Text style={styles.unit}> {unit}</Text> : null}
      </Text>
      {caption ? <Text style={styles.caption}>{caption}</Text> : null}
      {children}
    </Panel>
  );
}

const styles = StyleSheet.create({
  card: { padding: 14, gap: spacing.xxs },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { color: functional.textDim, fontSize: 14, fontWeight: '600' },
  value: {
    color: functional.text,
    fontSize: 27,
    fontWeight: '800',
    letterSpacing: -0.5,
    fontVariant: ['tabular-nums'],
  },
  unit: { color: functional.textDim, fontSize: 16, fontWeight: '700', letterSpacing: 0 },
  caption: { color: functional.textFaint, fontSize: 13 },
});

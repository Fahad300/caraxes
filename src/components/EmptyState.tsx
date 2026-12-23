import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';

import { functional, spacing } from '../lib/theme';
import { Button } from './Button';

type Props = {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  subtitle?: string;
  action?: { label: string; onPress: () => void };
};

export function EmptyState({ icon, title, subtitle, action }: Props) {
  return (
    <View style={styles.container}>
      <Ionicons name={icon} size={40} color={functional.textFaint} importantForAccessibility="no" />
      <Text style={styles.title}>{title}</Text>
      {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
      {action ? (
        <View style={styles.action}>
          <Button label={action.label} onPress={action.onPress} variant="secondary" />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { alignItems: 'center', gap: spacing.sm, padding: spacing.lg, marginTop: spacing.lg },
  title: { color: functional.text, fontSize: 17, fontWeight: '700', textAlign: 'center' },
  subtitle: { color: functional.textDim, fontSize: 15, lineHeight: 21, textAlign: 'center', maxWidth: 300 },
  action: { marginTop: spacing.sm },
});

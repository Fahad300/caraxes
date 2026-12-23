import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';

import { accent, functional, radius, spacing } from '../lib/theme';

// Something worth knowing before you go on.
export function Callout({ children, icon = 'information-circle-outline' }: { children: string; icon?: keyof typeof Ionicons.glyphMap }) {
  return (
    <View style={styles.box}>
      <Ionicons name={icon} size={20} color={accent.emberBright} />
      <Text style={styles.text}>{children}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    flexDirection: 'row',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: accent.emberLine,
    backgroundColor: accent.emberWash,
  },
  text: { flex: 1, color: functional.text, fontSize: 15, lineHeight: 21 },
});

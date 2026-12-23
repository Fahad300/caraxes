import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text } from 'react-native';

import { useReminderPermission } from '../lib/reminders';
import { accent, functional, radius, spacing } from '../lib/theme';

// Shown only while the phone isn't allowed to notify you.
export function RemindersPrompt() {
  const { granted, turnOn } = useReminderPermission();
  if (granted !== false) return null;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={turnOn}
      style={({ pressed }) => [styles.prompt, pressed && styles.pressed]}
    >
      <Ionicons name="notifications-outline" size={20} color={accent.emberBright} />
      <Text style={styles.text}>Get a reminder when each one is due</Text>
      <Text style={styles.action}>Turn on</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  prompt: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 48,
    paddingHorizontal: 12,
    borderRadius: radius.lg,
    backgroundColor: functional.raised,
  },
  pressed: { opacity: 0.6 },
  text: { flex: 1, color: functional.text, fontSize: 14, lineHeight: 19, paddingVertical: spacing.xs },
  action: { color: accent.emberBright, fontSize: 15, fontWeight: '700' },
});

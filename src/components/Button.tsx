import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { tap } from '../lib/haptics';
import { accent, functional, radius, spacing } from '../lib/theme';
import { ActionIcon, type ActionIconName } from './ActionIcon';

type Props = {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'danger';
  loading?: boolean;
  disabled?: boolean;
  icon?: ActionIconName;
};

// Compact action inside a form or card. A screen's single main action is
// PrimaryButton instead.
export function Button({ label, onPress, variant = 'primary', loading, disabled, icon }: Props) {
  const inactive = disabled || loading;
  const ink = variant === 'primary' ? accent.onEmber : functional.text;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!inactive, busy: !!loading }}
      disabled={inactive}
      onPress={() => {
        tap();
        onPress();
      }}
      style={({ pressed }) => [
        styles.base,
        variant === 'primary' ? styles.primary : variant === 'danger' ? styles.danger : styles.secondary,
        pressed && styles.pressed,
        disabled && !loading && styles.disabled,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={ink} />
      ) : (
        <View style={styles.content}>
          {icon ? <ActionIcon name={icon} size={18} color={ink} /> : null}
          <Text style={[styles.label, { color: ink }]}>{label}</Text>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: 50,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.xxl,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primary: { backgroundColor: accent.ember },
  danger: { backgroundColor: '#B91C1C' },
  secondary: { borderWidth: 1, borderColor: functional.border, backgroundColor: functional.raised },
  pressed: { opacity: 0.8 },
  disabled: { opacity: 0.5 },
  content: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  label: { fontSize: 16, fontWeight: '700' },
});

import { LinearGradient } from 'expo-linear-gradient';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { tap } from '../../lib/haptics';
import { accent, emberGradient, functionalDark, radius, spacing } from '../../lib/theme';
import { usePressScale } from './usePressScale';

interface Props {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
}

// The one primary action on a screen: ember fill with dark text, solid ember
// while pressed. Disabled uses the neutral elevated fill with faint text.
// While loading, the label keeps its space (hidden) under the spinner so the
// button never changes width, and presses are ignored.
export function PrimaryButton({ label, onPress, disabled, loading }: Props) {
  const inactive = !!disabled || !!loading;
  const { style, onPressIn, onPressOut } = usePressScale();

  return (
    <Animated.View style={style}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ disabled: inactive, busy: !!loading }}
        disabled={inactive}
        onPressIn={onPressIn}
        onPressOut={onPressOut}
        onPress={() => {
          tap();
          onPress();
        }}
        style={({ pressed }) => [
          styles.base,
          disabled ? styles.disabled : pressed ? styles.pressed : null,
        ]}
      >
        {disabled ? null : <LinearGradient colors={emberGradient} style={styles.fill} pointerEvents="none" />}
        <Text style={[styles.label, disabled && styles.labelDisabled, loading && styles.hidden]}>{label}</Text>
        {loading ? (
          <View style={styles.spinner} pointerEvents="none">
            <ActivityIndicator color={accent.onEmber} />
          </View>
        ) : null}
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: 54,
    borderRadius: radius.lg,
    overflow: 'hidden',
    paddingHorizontal: spacing.xxl,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fill: { ...StyleSheet.absoluteFill },
  pressed: { opacity: 0.85 },
  disabled: { backgroundColor: functionalDark.raised },
  label: { color: accent.onEmber, fontSize: 16, fontWeight: '800' },
  labelDisabled: { color: functionalDark.textFaint },
  hidden: { opacity: 0 },
  spinner: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

import { Ionicons } from '@expo/vector-icons';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { selection } from '../../lib/haptics';
import { functionalDark, radius, spacing } from '../../lib/theme';
import { usePressScale } from './usePressScale';
import { useSelectable } from './useSelectable';

// One icon family app-wide: Ionicons, outline variants only. The type makes a
// filled glyph a compile error.
type IoniconName = keyof typeof Ionicons.glyphMap;
export type OutlineIconName = Extract<IoniconName, `${string}-outline`>;

interface OptionCardProps {
  title: string;
  description?: string;
  icon?: OutlineIconName;
  selected: boolean;
  onPress: () => void;
}

// A single choice. The border is always 1.5 px and only changes color, and the
// check's slot is always reserved, so selecting never moves anything.
export function OptionCard({ title, description, icon, selected, onPress }: OptionCardProps) {
  const { style: pressStyle, onPressIn, onPressOut } = usePressScale();
  const { colorStyle, markStyle } = useSelectable(selected);

  return (
    <Animated.View style={pressStyle}>
      <Pressable
        accessibilityRole="radio"
        accessibilityState={{ checked: selected, selected }}
        accessibilityLabel={description ? `${title}. ${description}` : title}
        onPressIn={onPressIn}
        onPressOut={onPressOut}
        onPress={() => {
          // Feedback only when the value actually changes.
          if (!selected) selection();
          onPress();
        }}
      >
        <Animated.View style={[styles.card, colorStyle]}>
          {icon ? (
            <Ionicons
              name={icon}
              size={28}
              color={selected ? functionalDark.text : functionalDark.textDim}
              style={styles.icon}
            />
          ) : null}
          <View style={styles.text}>
            <Text style={styles.title}>{title}</Text>
            {description ? <Text style={styles.description}>{description}</Text> : null}
          </View>
          <Animated.View style={[styles.mark, markStyle]}>
            <Ionicons name="checkmark-outline" size={24} color={functionalDark.text} />
          </Animated.View>
        </Animated.View>
      </Pressable>
    </Animated.View>
  );
}

// Single-select container. The cards are controlled by the parent; this only
// provides the radiogroup semantics and spacing.
export function OptionGroup({ label, children }: { label?: string; children: ReactNode }) {
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={styles.group}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: spacing.sm },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 80,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: radius.xl,
    borderWidth: 1.5,
  },
  icon: { width: 30 },
  text: { flex: 1, gap: 2 },
  title: { color: functionalDark.text, fontSize: 19, fontWeight: '700', letterSpacing: -0.2 },
  description: { color: functionalDark.textDim, fontSize: 14, lineHeight: 19, fontWeight: '400' },
  mark: { width: 26, height: 26, alignItems: 'center', justifyContent: 'center' },
});

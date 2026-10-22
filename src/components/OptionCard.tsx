import { Pressable, StyleSheet, Text, View } from 'react-native';

import { brand, functional, radius, spacing } from '../lib/theme';

interface Props {
  title: string;
  description?: string;
  selected: boolean;
  onPress: () => void;
}

// A tappable choice. Radio semantics: pick exactly one from a group.
export function OptionCard({ title, description, selected, onPress }: Props) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected, checked: selected }}
      accessibilityLabel={description ? `${title}. ${description}` : title}
      onPress={onPress}
      style={({ pressed }) => [styles.card, selected && styles.selected, pressed && styles.pressed]}
    >
      <View style={[styles.radio, selected && styles.radioSelected]}>
        {selected ? <View style={styles.radioDot} /> : null}
      </View>
      <View style={styles.text}>
        <Text style={styles.title}>{title}</Text>
        {description ? <Text style={styles.description}>{description}</Text> : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 56,
    padding: spacing.md,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: functional.border,
    backgroundColor: functional.elevated,
  },
  selected: { borderColor: brand.redBright },
  pressed: { opacity: 0.8 },
  radio: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: functional.textFaint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioSelected: { borderColor: brand.redBright },
  radioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: brand.redBright },
  text: { flex: 1, gap: 2 },
  title: { color: functional.text, fontSize: 16, fontWeight: '700' },
  description: { color: functional.textDim, fontSize: 13, lineHeight: 18 },
});

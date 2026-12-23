import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Image, Pressable, StyleSheet, Text, View, type ImageSourcePropType } from 'react-native';
import Animated from 'react-native-reanimated';

import { selection } from '../../lib/haptics';
import { accent, brand, functionalDark, radius, spacing } from '../../lib/theme';
import { usePressScale } from './usePressScale';

interface Props {
  title: string;
  image: ImageSourcePropType;
  selected: boolean;
  onPress: () => void;
}

// A choice backed by real photography: the image fills the whole card, not a
// small thumbnail next to a label. Used where the app actually has
// identity-level art (e.g. sex selection), never stretched to cover
// abstract choices that have no natural photo subject.
export function PhotoOptionCard({ title, image, selected, onPress }: Props) {
  const { style: pressStyle, onPressIn, onPressOut } = usePressScale();

  return (
    <Animated.View style={[styles.wrap, pressStyle]}>
      <Pressable
        accessibilityRole="radio"
        accessibilityState={{ checked: selected, selected }}
        accessibilityLabel={title}
        onPressIn={onPressIn}
        onPressOut={onPressOut}
        onPress={() => {
          if (!selected) selection();
          onPress();
        }}
        style={[styles.card, selected && styles.selected]}
      >
        <Image source={image} style={styles.image} accessibilityIgnoresInvertColors />
        <LinearGradient colors={['transparent', 'rgba(11,11,15,0.92)']} style={styles.scrim} />
        <Text style={styles.title}>{title}</Text>
        {selected ? (
          <View style={styles.badge}>
            <Ionicons name="checkmark" size={16} color={accent.onEmber} />
          </View>
        ) : null}
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, aspectRatio: 0.78 },
  card: {
    flex: 1,
    borderRadius: radius.xl,
    overflow: 'hidden',
    borderWidth: 2.5,
    borderColor: 'transparent',
    backgroundColor: functionalDark.elevated,
  },
  selected: { borderColor: brand.red },
  image: { ...StyleSheet.absoluteFill, width: '100%', height: '100%', resizeMode: 'cover' },
  scrim: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '55%' },
  title: {
    position: 'absolute',
    left: spacing.lg,
    bottom: spacing.lg,
    color: functionalDark.text,
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  badge: {
    position: 'absolute',
    top: spacing.md,
    right: spacing.md,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: brand.red,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

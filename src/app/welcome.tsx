import { router } from 'expo-router';
import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Display } from '../components/Display';
import { FaceBackdrop } from '../components/onboarding/FaceArt';
import { PrimaryButton } from '../components/onboarding/PrimaryButton';
import { duration, easeOut, useMotion } from '../lib/motion';
import { brand, functional, spacing } from '../lib/theme';

// One-shot entrance (design doc: "Onboarding motion" allows exactly this,
// once per launch) - fade and rise, never a loop.
export default function Welcome() {
  const insets = useSafeAreaInsets();
  const { reduced, fade, distance } = useMotion();

  const progress = useSharedValue(0);
  useEffect(() => {
    progress.set(withTiming(1, { duration: fade(duration.entrance), easing: easeOut }));
  }, [progress, fade]);

  // `distance` is a plain JS closure, not a worklet - call it here on the JS
  // thread and capture only the resulting number, which a worklet may close
  // over safely.
  const riseDistance = distance(16);
  const heroStyle = useAnimatedStyle(() => ({
    opacity: progress.get(),
    transform: [{ translateY: (1 - progress.get()) * riseDistance }],
  }));

  return (
    <View
      style={[
        styles.screen,
        { paddingTop: insets.top + spacing.xxl, paddingBottom: insets.bottom + spacing.xxl },
      ]}
    >
      <FaceBackdrop />
      <Animated.View style={[styles.hero, reduced ? null : heroStyle]}>
        <Display size={52} accessibilityRole="header">
          Caraxes
        </Display>
        <Text style={styles.tagline}>Train, eat, sleep, and watch the numbers climb.</Text>
      </Animated.View>

      <View style={styles.actions}>
        <PrimaryButton label="Get started" onPress={() => router.replace('/onboarding')} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: brand.black,
    paddingHorizontal: spacing.xxl,
  },
  hero: { flex: 1, alignItems: 'center', justifyContent: 'flex-end', gap: spacing.sm, paddingBottom: 36 },
  tagline: {
    color: functional.text,
    fontSize: 17,
    lineHeight: 24,
    textAlign: 'center',
    maxWidth: 280,
  },
  actions: { gap: spacing.md },
});

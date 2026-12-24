import { useMutation } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '../components/Button';
import { Display } from '../components/Display';
import { FaceBackdrop } from '../components/onboarding/FaceArt';
import { PrimaryButton } from '../components/onboarding/PrimaryButton';
import { importBackup } from '../lib/backup/backup';
import { duration, easeOut, useMotion } from '../lib/motion';
import { brand, dangerText, functional, spacing } from '../lib/theme';

// One-shot entrance (design doc: "Onboarding motion" allows exactly this,
// once per launch) - fade and rise, never a loop.
export default function Welcome() {
  const insets = useSafeAreaInsets();
  const { reduced, fade, distance } = useMotion();
  // For a new or wiped phone: with a backup there is nothing to set up, and the
  // app opens by itself once it is in.
  const restore = useMutation({ mutationFn: importBackup });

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
        {restore.isError ? (
          <Text style={styles.error} accessibilityLiveRegion="polite">
            {restore.error.message}
          </Text>
        ) : null}
        <PrimaryButton label="Get started" onPress={() => router.replace('/onboarding')} disabled={restore.isPending} />
        <Button label="I have a backup" variant="secondary" onPress={() => restore.mutate()} loading={restore.isPending} />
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
  error: { color: dangerText, fontSize: 15, lineHeight: 21, textAlign: 'center' },
});

import { useEffect, useRef } from 'react';
import { AccessibilityInfo, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing, FadeIn, cancelAnimation, interpolate, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Defs, Path, RadialGradient, Stop } from 'react-native-svg';

import { useLockState } from '../lib/appLock';
import { partyDone, useParty } from '../lib/badgeParty';
import type { Badge } from '../lib/badges';
import { playBadgeSound } from '../lib/badgeSound';
import { success } from '../lib/haptics';
import { useMotion } from '../lib/motion';
import { accent, functional, spacing } from '../lib/theme';
import { useBadges } from '../lib/useBadges';
import { AboveAll } from './AboveAll';
import { BadgeArt } from './BadgeArt';
import { Button } from './Button';
import { Display } from './Display';

const ART = 240;
const EARLY_MS = 1200;
const RAYS = 460;
const SPARKS = Array.from({ length: 22 }, (_, i) => {
  const angle = (i / 22) * Math.PI * 2 + (i % 3) * 0.13;
  const far = 150 + ((i * 53) % 90);
  return { x: Math.cos(angle) * far, y: Math.sin(angle) * far, size: 4 + ((i * 7) % 6), gold: i % 3 !== 0 };
});
const RAY_PATHS = Array.from({ length: 12 }, (_, i) => {
  const at = (turn: number) => `${50 + 50 * Math.cos(turn)} ${50 + 50 * Math.sin(turn)}`;
  const middle = (i / 12) * Math.PI * 2;
  return `M50 50 L${at(middle - 0.1)} L${at(middle + 0.1)} Z`;
});

// A badge you just earned, over whatever you were doing. One at a time.
export function BadgeParty() {
  const waiting = useParty();
  const badges = useBadges();
  const open = useLockState() === 'open';
  const badge = badges.find((b) => b.id === waiting[0]);
  if (!badge || !open) return null;
  return (
    <AboveAll>
      <Party key={badge.id} badge={badge} more={waiting.length - 1} />
    </AboveAll>
  );
}

function Party({ badge, more }: { badge: Badge; more: number }) {
  const { reduced } = useMotion();
  const arrive = useSharedValue(reduced ? 1 : 0);
  const burst = useSharedValue(0);
  const turn = useSharedValue(0);
  const shownAt = useRef(0);

  useEffect(() => {
    shownAt.current = Date.now();
    success();
    void playBadgeSound();
    AccessibilityInfo.announceForAccessibility(`Badge earned. ${badge.title}. ${badge.detail}`);
    if (reduced) return;
    arrive.value = withSequence(withTiming(0, { duration: 0 }), withDelay(80, withSpring(1, { duration: 700, dampingRatio: 0.55 })));
    burst.value = withDelay(260, withTiming(1, { duration: 1300, easing: Easing.out(Easing.cubic) }));
    turn.value = withRepeat(withTiming(1, { duration: 24_000, easing: Easing.linear }), -1);
    return () => cancelAnimation(turn);
  }, [arrive, badge.detail, badge.title, burst, reduced, turn]);

  const art = useAnimatedStyle(() => ({
    opacity: interpolate(arrive.value, [0, 0.3], [0, 1], 'clamp'),
    transform: [{ scale: interpolate(arrive.value, [0, 1], [0.2, 1]) }, { rotate: `${interpolate(arrive.value, [0, 1], [-25, 0])}deg` }],
  }));
  const rays = useAnimatedStyle(() => ({
    opacity: interpolate(arrive.value, [0.4, 1], [0, 1], 'clamp'),
    transform: [{ rotate: `${turn.value * 360}deg` }],
  }));

  // A tap meant for the screen underneath shouldn't sweep it away.
  function tapped() {
    if (Date.now() - shownAt.current > EARLY_MS) partyDone();
  }

  return (
    <View style={styles.screen} accessibilityViewIsModal>
      <Text style={styles.label}>Badge earned</Text>
      <View style={styles.stage}>
        <Animated.View style={[styles.rays, rays]} pointerEvents="none">
          <Svg width={RAYS} height={RAYS} viewBox="0 0 100 100">
            <Defs>
              <RadialGradient id="badgeRays" cx="50" cy="50" r="50" gradientUnits="userSpaceOnUse">
                <Stop offset="0.2" stopColor={accent.gold} stopOpacity={0.34} />
                <Stop offset="1" stopColor={accent.gold} stopOpacity={0} />
              </RadialGradient>
            </Defs>
            {RAY_PATHS.map((d) => (
              <Path key={d} d={d} fill="url(#badgeRays)" />
            ))}
          </Svg>
        </Animated.View>
        {reduced ? null : SPARKS.map((s, i) => <Spark key={i} burst={burst} {...s} />)}
        <Animated.View style={art}>
          <BadgeArt badge={badge} size={ART} />
        </Animated.View>
      </View>
      <Animated.View entering={FadeIn.delay(reduced ? 0 : 420).duration(320)} style={styles.words}>
        <Display size={34} style={styles.title} accessibilityRole="header">
          {badge.title}
        </Display>
        <Text style={styles.detail}>{badge.detail}</Text>
      </Animated.View>
      <View style={styles.action}>
        <Button label={more > 0 ? `Next badge, ${more} more` : 'Continue'} onPress={partyDone} />
      </View>
      {/* Anywhere works, for a hand that is busy with a barbell. */}
      <Pressable accessible={false} onPress={tapped} style={styles.anywhere} />
    </View>
  );
}

function Spark({ burst, x, y, size, gold }: { burst: SharedValue<number>; x: number; y: number; size: number; gold: boolean }) {
  const style = useAnimatedStyle(() => ({
    opacity: interpolate(burst.value, [0, 0.08, 0.55, 1], [0, 1, 1, 0]),
    transform: [
      { translateX: x * burst.value },
      { translateY: y * burst.value + 70 * burst.value * burst.value },
      { scale: interpolate(burst.value, [0, 1], [1.3, 0.4]) },
    ],
  }));
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.spark,
        { width: size, height: size, borderRadius: size / 2, backgroundColor: gold ? accent.gold : accent.emberBright },
        style,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  screen: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xxl,
    gap: spacing.xl,
    overflow: 'hidden',
    backgroundColor: functional.background,
  },
  label: { color: accent.gold, fontSize: 18, fontWeight: '800' },
  stage: { width: ART, height: ART, alignItems: 'center', justifyContent: 'center' },
  rays: { position: 'absolute', width: RAYS, height: RAYS, left: (ART - RAYS) / 2, top: (ART - RAYS) / 2 },
  spark: { position: 'absolute' },
  words: { gap: spacing.sm, alignItems: 'center' },
  title: { color: accent.gold, textAlign: 'center' },
  detail: { color: functional.text, fontSize: 18, lineHeight: 25, textAlign: 'center' },
  action: { alignSelf: 'stretch', zIndex: 2 },
  anywhere: { ...StyleSheet.absoluteFill, zIndex: 1 },
});

import { Ionicons } from '@expo/vector-icons';
import { useEffect, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  interpolateColor,
  useAnimatedProps,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, LinearGradient, Path, Stop } from 'react-native-svg';

import type { RingColors } from '../lib/theme';

const AnimatedPath = Animated.createAnimatedComponent(Path);

const GAP = 4;
// The left half starts this much early, so no line shows where the halves meet.
const SEAM = 0.5;
const FILL_MS = 1100;
const STAGGER_MS = 130;
// Past two laps another one looks the same.
const MAX_LAPS = 2;

export interface Ring {
  key: string;
  // 1 closes the ring; more runs on over its own start.
  fraction: number;
  colors: RingColors;
  icon: keyof typeof Ionicons.glyphMap;
}

interface Props {
  // Outside in.
  rings: Ring[];
  size: number;
  children?: ReactNode;
}

// Rings in the way of iPhone's Activity: they sweep up when Home opens and
// again whenever something is logged. What sits in the middle is up to you.
export function ActivityRings({ rings, size, children }: Props) {
  const stroke = Math.round(size * 0.088);
  const hole = size - 2 * (rings.length * stroke + (rings.length - 1) * GAP);
  const reduced = useReducedMotion();
  const glow = useSharedValue(0);

  useEffect(() => {
    if (reduced) return;
    glow.value = withRepeat(withTiming(1, { duration: 1600, easing: Easing.inOut(Easing.quad) }), -1, true);
    return () => cancelAnimation(glow);
  }, [glow, reduced]);

  return (
    <View style={{ width: size, height: size }}>
      {rings.map((ring, i) => {
        const inset = i * (stroke + GAP);
        return (
          <View key={ring.key} style={{ position: 'absolute', left: inset, top: inset }}>
            <OneRing ring={ring} size={size - 2 * inset} stroke={stroke} delay={i * STAGGER_MS} glow={glow} />
          </View>
        );
      })}
      <View style={styles.middle}>
        <View style={[styles.hole, { width: hole, height: hole }]}>{children}</View>
      </View>
    </View>
  );
}

interface OneRingProps {
  ring: Ring;
  size: number;
  stroke: number;
  delay: number;
  glow: SharedValue<number>;
}

function OneRing({ ring, size, stroke, delay, glow }: OneRingProps) {
  const { colors } = ring;
  const target = Math.min(MAX_LAPS, Math.max(0, ring.fraction));
  const reduced = useReducedMotion();
  const laps = useSharedValue(reduced ? target : 0);

  useEffect(() => {
    laps.value = reduced
      ? target
      : withDelay(delay, withTiming(target, { duration: FILL_MS, easing: Easing.out(Easing.cubic) }));
  }, [laps, target, delay, reduced]);

  const c = size / 2;
  const r = (size - stroke) / 2;
  const half = Math.PI * r;
  const mid = blend(colors.from, colors.to);

  // SVG has no gradient that follows a circle, so the ring is two half circles,
  // each with its own: down the right side, then up the left.
  const right = useAnimatedProps(() => ({ strokeDashoffset: half * (1 - Math.min(1, laps.value * 2)) }));
  const left = useAnimatedProps(() => ({
    strokeDashoffset: (half + SEAM) * (1 - Math.min(1, Math.max(0, laps.value * 2 - 1))),
  }));
  // A second lap turns the finished ring, so its bright end keeps moving.
  const turn = useAnimatedStyle(() => ({ transform: [{ rotate: `${Math.max(0, laps.value - 1) * 360}deg` }] }));
  const head = useAnimatedStyle(() => ({ transform: [{ rotate: `${Math.min(1, laps.value) * 360}deg` }] }));
  const headColor = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(laps.value, [0, 1], [colors.from, colors.to]),
  }));
  const shadow = useAnimatedStyle(() => ({ opacity: Math.min(1, Math.max(0, (laps.value - 0.9) * 10)) }));
  const halo = useAnimatedStyle(() => ({ opacity: 0.04 + 0.22 * glow.value }));

  const cap = { left: c - stroke / 2, width: stroke, height: stroke, borderRadius: stroke / 2 };
  const gradient = `ring-${ring.key}`;
  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Circle cx={c} cy={c} r={r} stroke={colors.track} strokeWidth={stroke} fill="none" />
      </Svg>
      <Animated.View style={[StyleSheet.absoluteFill, turn]}>
        <Svg width={size} height={size}>
          <Defs>
            <LinearGradient id={`${gradient}-a`} x1="0" y1={c - r} x2="0" y2={c + r} gradientUnits="userSpaceOnUse">
              <Stop offset="0" stopColor={colors.from} />
              <Stop offset="1" stopColor={mid} />
            </LinearGradient>
            <LinearGradient id={`${gradient}-b`} x1="0" y1={c - r} x2="0" y2={c + r} gradientUnits="userSpaceOnUse">
              <Stop offset="0" stopColor={colors.to} />
              <Stop offset="1" stopColor={mid} />
            </LinearGradient>
          </Defs>
          <Circle cx={c} cy={c - r} r={stroke / 2} fill={colors.from} />
          <AnimatedPath
            d={`M ${c} ${c - r} A ${r} ${r} 0 0 1 ${c} ${c + r}`}
            stroke={`url(#${gradient}-a)`}
            strokeWidth={stroke}
            strokeDasharray={[half, half * 2]}
            fill="none"
            animatedProps={right}
          />
          <AnimatedPath
            d={`M ${c + SEAM} ${c + r} L ${c} ${c + r} A ${r} ${r} 0 0 1 ${c} ${c - r}`}
            stroke={`url(#${gradient}-b)`}
            strokeWidth={stroke}
            strokeDasharray={[half + SEAM, half * 2]}
            fill="none"
            animatedProps={left}
          />
        </Svg>
        <Animated.View style={[StyleSheet.absoluteFill, head]}>
          <Animated.View style={[styles.cap, cap, styles.shadow, { transform: [{ translateX: stroke * 0.22 }] }, shadow]} />
          <Animated.View style={[styles.cap, cap, headColor]}>
            <Animated.View style={[styles.halo, { borderRadius: stroke / 2 }, halo]} />
          </Animated.View>
        </Animated.View>
      </Animated.View>
      <View style={[styles.icon, { left: c - stroke / 2, width: stroke, height: stroke }]}>
        <Ionicons name={ring.icon} size={Math.round(stroke * 0.64)} color={colors.on} />
      </View>
    </View>
  );
}

// The colour halfway between two hex colours.
function blend(a: string, b: string): string {
  const at = (hex: string, i: number) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);
  return `#${[0, 1, 2].map((i) => Math.round((at(a, i) + at(b, i)) / 2).toString(16).padStart(2, '0')).join('')}`;
}

const styles = StyleSheet.create({
  middle: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  hole: { alignItems: 'center', justifyContent: 'center' },
  cap: { position: 'absolute', top: 0 },
  shadow: { backgroundColor: 'rgba(0,0,0,0.38)' },
  halo: { flex: 1, backgroundColor: '#FFFFFF' },
  icon: { position: 'absolute', top: 0, alignItems: 'center', justifyContent: 'center' },
});

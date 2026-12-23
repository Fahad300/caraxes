import { useEffect } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, Ellipse, RadialGradient, Stop } from 'react-native-svg';

import { duration, easeInOut, useMotion } from '../../lib/motion';
import { accent } from '../../lib/theme';

const ART = { width: 420, height: 560 }; // assets/art/flame.png
const CORE = '#FFF3C4'; // the artwork's own light

// The three circuit lines in the artwork, from the far end up to the bright
// dot, in the picture's pixels.
const CIRCUITS: [x: number, y: number][][] = [
  [[128, 253], [130, 238], [137, 223], [150, 207], [170, 190], [187, 173], [197, 159]],
  [[103, 467], [87, 450], [72, 430], [64, 400], [57, 360], [54, 337], [55, 317], [59, 293], [66, 276]],
  [[327, 447], [325, 417], [333, 393], [358, 370], [363, 347], [364, 317], [360, 290], [353, 269]],
];
// Each line fires in turn: when its spark sets off and when it lands.
const WINDOWS: [start: number, end: number][] = [[0.02, 0.24], [0.32, 0.58], [0.64, 0.9]];

interface Props {
  width: number;
  // Quicker, brighter circuits while it waits for an answer.
  busy?: boolean;
  // The turning ring and the light it hovers on. Leave off beside text.
  rig?: boolean;
}

// The Flame itself: hovering, with light running along its circuits. The only
// looping motion in the app; Reduce Motion leaves it still.
export function FlameFace({ width, busy = false, rig = false }: Props) {
  const { reduced } = useMotion();
  const height = (width * ART.height) / ART.width;
  const hover = useSharedValue(0);
  const pulse = useSharedValue(0);
  const spin = useSharedValue(0);
  const alert = useSharedValue(busy ? 1 : 0);

  useEffect(() => {
    if (reduced) return;
    hover.set(withRepeat(withTiming(1, { duration: 1900, easing: easeInOut }), -1, true));
    return () => {
      cancelAnimation(hover);
      hover.set(0);
    };
  }, [hover, reduced]);

  useEffect(() => {
    alert.set(withTiming(busy ? 1 : 0, { duration: duration.base }));
    if (reduced) return;
    const linear = Easing.linear;
    // Each turn starts again where the last speed left the ring.
    const from = spin.get() % 360;
    spin.set(from);
    spin.set(withRepeat(withTiming(from + 360, { duration: busy ? 1800 : 16000, easing: linear }), -1));
    pulse.set(0);
    pulse.set(withRepeat(withTiming(1, { duration: busy ? 1300 : 4200, easing: linear }), -1));
    return () => {
      cancelAnimation(spin);
      cancelAnimation(pulse);
      pulse.set(0);
    };
  }, [alert, busy, pulse, reduced, spin]);

  const lift = height * 0.06;
  const body = useAnimatedStyle(() => ({
    transform: [
      { translateY: interpolate(hover.get(), [0, 1], [lift / 2, -lift / 2]) },
      { rotate: `${interpolate(hover.get(), [0, 1], [-1.2, 1.2])}deg` },
    ],
  }));
  const ring = useAnimatedStyle(() => ({
    opacity: interpolate(alert.get(), [0, 1], [0.5, 1]),
    transform: [{ rotate: `${spin.get()}deg` }],
  }));
  // The light underneath tightens as the Flame comes down.
  const light = useAnimatedStyle(() => ({
    opacity: interpolate(hover.get(), [0, 1], [0.9, 0.45]),
    transform: [{ scaleX: interpolate(hover.get(), [0, 1], [0.8, 1.1]) }],
  }));

  const across = width * 1.3;
  return (
    <View style={{ width, height }} pointerEvents="none" accessible={false}>
      {rig ? (
        <>
          <Animated.View
            style={[styles.layer, { width, height: height * 0.16, bottom: -height * 0.1 }, light]}
          >
            <Svg width="100%" height="100%" viewBox="0 0 100 20" preserveAspectRatio="none">
              <Defs>
                <RadialGradient id="flameLight" cx="50%" cy="50%" rx="50%" ry="50%">
                  <Stop offset="0" stopColor={accent.emberBright} stopOpacity={0.9} />
                  <Stop offset="1" stopColor={accent.ember} stopOpacity={0} />
                </RadialGradient>
              </Defs>
              <Ellipse cx="50" cy="10" rx="50" ry="10" fill="url(#flameLight)" />
            </Svg>
          </Animated.View>
          <Animated.View
            style={[
              styles.layer,
              { width: across, height: across, left: (width - across) / 2, top: height * 0.56 - across / 2 },
              ring,
            ]}
          >
            <Svg width="100%" height="100%" viewBox="0 0 100 100">
              <Circle
                cx="50"
                cy="50"
                r="47"
                fill="none"
                stroke={accent.emberBright}
                strokeWidth={2.4}
                strokeDasharray="52 12 14 12 4 4.43"
              />
            </Svg>
          </Animated.View>
        </>
      ) : null}
      <Animated.View style={[styles.layer, { width, height }, body]}>
        <Image
          source={require('../../../assets/art/flame.png')}
          style={{ width, height }}
          resizeMode="contain"
          accessibilityIgnoresInvertColors
        />
        {reduced
          ? null
          : CIRCUITS.map((line, i) => (
              <Spark key={i} line={line} window={WINDOWS[i]} scale={width / ART.width} pulse={pulse} />
            ))}
      </Animated.View>
    </View>
  );
}

interface SparkProps {
  line: [x: number, y: number][];
  window: [start: number, end: number];
  scale: number;
  pulse: SharedValue<number>;
}

// Light that runs up one circuit line, then flares at the dot.
function Spark({ line, window: [start, end], scale, pulse }: SparkProps) {
  const size = Math.max(3, 15 * scale);
  const flare = 54 * scale;
  const times = line.map((_, i) => start + ((end - start) * i) / (line.length - 1));
  const xs = line.map(([x]) => x * scale - size / 2);
  const ys = line.map(([, y]) => y * scale - size / 2);
  const [dotX, dotY] = line[line.length - 1];

  const spark = useAnimatedStyle(() => ({
    opacity: interpolate(pulse.get(), [start - 0.01, start + 0.03, end, end + 0.02], [0, 1, 1, 0], 'clamp'),
    transform: [
      { translateX: interpolate(pulse.get(), times, xs, 'clamp') },
      { translateY: interpolate(pulse.get(), times, ys, 'clamp') },
    ],
  }));
  const glow = useAnimatedStyle(() => ({
    opacity: interpolate(pulse.get(), [end - 0.02, end + 0.01, end + 0.1], [0, 0.95, 0], 'clamp'),
    transform: [{ scale: interpolate(pulse.get(), [end - 0.02, end + 0.1], [0.4, 1.15], 'clamp') }],
  }));

  return (
    <>
      <Animated.View
        style={[
          styles.light,
          { width: flare, height: flare, borderRadius: flare / 2, left: dotX * scale - flare / 2, top: dotY * scale - flare / 2 },
          glow,
        ]}
      />
      <Animated.View style={[styles.light, { left: 0, top: 0, width: size, height: size, borderRadius: size / 2 }, spark]} />
    </>
  );
}

const styles = StyleSheet.create({
  layer: { position: 'absolute' },
  light: {
    position: 'absolute',
    backgroundColor: CORE,
    shadowColor: CORE,
    shadowOpacity: 1,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 0 },
  },
});

import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { accent, functional } from '../lib/theme';

interface Props {
  // 0..1; values outside the range are clamped.
  fraction: number;
  size?: number;
  strokeWidth?: number;
  value?: string;
  label?: string;
  // In the middle instead of a value.
  children?: ReactNode;
}

// Apple Fitness-style activity ring: how much of today's planned sets are
// logged. Rotated so progress fills clockwise starting at 12 o'clock.
export function ProgressRing({ fraction, size = 92, strokeWidth = 7, value, label, children }: Props) {
  const clamped = Math.min(1, Math.max(0, fraction));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const center = size / 2;

  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size} style={styles.svg}>
        <Circle
          cx={center}
          cy={center}
          r={radius}
          stroke={functional.border}
          strokeWidth={strokeWidth}
          fill="none"
        />
        {clamped > 0 ? (
          <Circle
            cx={center}
            cy={center}
            r={radius}
            stroke={accent.ember}
            strokeWidth={strokeWidth}
            fill="none"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={circumference * (1 - clamped)}
            transform={`rotate(-90 ${center} ${center})`}
          />
        ) : null}
      </Svg>
      <View
        style={styles.center}
        accessibilityRole="progressbar"
        accessibilityValue={{ min: 0, max: 100, now: Math.round(clamped * 100) }}
      >
        {children}
        {value ? <Text style={[styles.value, { fontSize: Math.round(size * 0.22) }]}>{value}</Text> : null}
        {label ? <Text style={[styles.label, { fontSize: Math.max(12, Math.round(size * 0.085)) }]}>{label}</Text> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  svg: { position: 'absolute' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  value: { color: functional.text, fontWeight: '800', fontVariant: ['tabular-nums'] },
  label: { color: functional.textDim, fontWeight: '600', marginTop: 1 },
});

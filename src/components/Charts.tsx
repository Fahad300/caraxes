import { useState } from 'react';
import { StyleSheet, Text, View, type GestureResponderEvent } from 'react-native';
import Svg, { Circle, Defs, Line, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

import { shortDate } from '../lib/dates';
import { selection } from '../lib/haptics';
import type { Point } from '../lib/stats';
import { accent, functional, spacing } from '../lib/theme';

const dayNumber = (dateKey: string) => {
  const [y, m, d] = dateKey.split('-').map(Number);
  return Date.UTC(y, m - 1, d) / 86_400_000;
};

const PAD = 10;

// x by real date, so a two-week gap looks like one.
function layout(points: Point[], width: number, height: number, pad: number) {
  const days = points.map((p) => dayNumber(p.dateKey));
  const values = points.map((p) => p.value);
  const firstDay = days[0];
  const daySpan = days[days.length - 1] - firstDay || 1;
  const low = Math.min(...values);
  const span = Math.max(...values) - low;
  return points.map((p, i) => ({
    x: points.length === 1 ? width / 2 : pad + ((days[i] - firstDay) / daySpan) * (width - pad * 2),
    y: span === 0 ? height / 2 : height - pad - ((p.value - low) / span) * (height - pad * 2),
  }));
}

const toPath = (at: { x: number; y: number }[]) =>
  at.map(({ x, y }, i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ');

export function Sparkline({ points, width = 104, height = 40 }: { points: Point[]; width?: number; height?: number }) {
  if (points.length < 2) return null;
  const at = layout(points, width, height, 5);
  const last = at[at.length - 1];
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width={width} height={height}>
        <Path d={toPath(at)} stroke={accent.ember} strokeWidth={2} fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <Circle cx={last.x} cy={last.y} r={4} fill={accent.ember} />
      </Svg>
    </View>
  );
}

interface LineChartProps {
  points: Point[];
  format: (value: number) => string;
  description: string; // what the line is, for VoiceOver
  height?: number;
}

// One series over time. Touch and drag to read any day; at rest it reads the
// latest one.
export function LineChart({ points, format, description, height = 150 }: LineChartProps) {
  const [width, setWidth] = useState(0);
  const [touched, setTouched] = useState<number | null>(null);
  const at = width > 0 ? layout(points, width, height, PAD) : [];
  const index = touched !== null && touched < points.length ? touched : points.length - 1;
  const focus = at[index];

  function track(e: GestureResponderEvent) {
    const x = e.nativeEvent.locationX;
    let nearest = 0;
    at.forEach((p, i) => {
      if (Math.abs(p.x - x) < Math.abs(at[nearest].x - x)) nearest = i;
    });
    if (nearest !== touched) {
      setTouched(nearest);
      selection();
    }
  }

  const values = points.map((p) => p.value);
  return (
    <View>
      <View style={styles.readout}>
        <Text style={styles.readoutValue}>{format(points[index].value)}</Text>
        <Text style={styles.readoutDate}>{shortDate(points[index].dateKey)}</Text>
      </View>
      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel={`${description}. ${points.length} days, from ${format(values[0])} to ${format(values[values.length - 1])}, highest ${format(Math.max(...values))}.`}
        style={{ height }}
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        onStartShouldSetResponder={() => true}
        onMoveShouldSetResponder={() => true}
        onResponderTerminationRequest={() => true}
        onResponderGrant={track}
        onResponderMove={track}
        onResponderRelease={() => setTouched(null)}
        onResponderTerminate={() => setTouched(null)}
      >
        {focus ? (
          <Svg width={width} height={height} pointerEvents="none">
            <Defs>
              <LinearGradient id="chartFill" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={accent.ember} stopOpacity={0.28} />
                <Stop offset="1" stopColor={accent.ember} stopOpacity={0} />
              </LinearGradient>
            </Defs>
            {[PAD, height / 2, height - PAD].map((y) => (
              <Line key={y} x1={0} x2={width} y1={y} y2={y} stroke={functional.border} strokeWidth={1} />
            ))}
            {at.length > 1 ? (
              <>
                <Path d={`${toPath(at)} L${at[at.length - 1].x},${height} L${at[0].x},${height} Z`} fill="url(#chartFill)" />
                <Path d={toPath(at)} stroke={accent.ember} strokeWidth={2.5} fill="none" strokeLinecap="round" strokeLinejoin="round" />
              </>
            ) : null}
            {touched !== null ? (
              <Line x1={focus.x} x2={focus.x} y1={0} y2={height} stroke={functional.textFaint} strokeWidth={1} />
            ) : null}
            <Circle cx={focus.x} cy={focus.y} r={6} fill={accent.ember} stroke={functional.elevated} strokeWidth={3} />
          </Svg>
        ) : null}
      </View>
      {points.length > 1 ? (
        <View style={styles.axis}>
          <Text style={styles.axisText}>{shortDate(points[0].dateKey)}</Text>
          <Text style={styles.axisText}>{shortDate(points[points.length - 1].dateKey)}</Text>
        </View>
      ) : null}
    </View>
  );
}

// Weekly totals. The current week is solid, earlier ones step back; tap a bar
// to read it.
export function WeekBars({ points, format, height = 96 }: { points: Point[]; format: (value: number) => string; height?: number }) {
  const [picked, setPicked] = useState<number | null>(null);
  const max = Math.max(...points.map((p) => p.value), 1);
  const index = picked ?? points.length - 1;
  return (
    <View>
      <View style={styles.readout}>
        <Text style={styles.readoutValue}>{format(points[index].value)}</Text>
        <Text style={styles.readoutDate}>
          {index === points.length - 1 ? 'This week' : `Week of ${shortDate(points[index].dateKey)}`}
        </Text>
      </View>
      <View style={[styles.bars, { height }]}>
        {points.map((p, i) => {
          const tall = Math.max(3, (p.value / max) * height);
          return (
            <View
              key={p.dateKey}
              accessible
              accessibilityRole="button"
              accessibilityLabel={`Week of ${shortDate(p.dateKey)}: ${format(p.value)}`}
              onStartShouldSetResponder={() => true}
              onResponderRelease={() => {
                selection();
                setPicked(i);
              }}
              style={styles.barSlot}
            >
              <Svg width="100%" height={tall}>
                <Rect
                  x="0"
                  y="0"
                  width="100%"
                  height={tall + 4}
                  rx={4}
                  fill={p.value === 0 ? functional.border : accent.ember}
                  opacity={p.value === 0 || i === index ? 1 : 0.4}
                />
              </Svg>
            </View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  readout: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.sm, marginBottom: spacing.sm },
  readoutValue: { color: functional.text, fontSize: 30, fontWeight: '800', letterSpacing: -0.5, fontVariant: ['tabular-nums'] },
  readoutDate: { color: functional.textDim, fontSize: 14, fontWeight: '600' },
  axis: { flexDirection: 'row', justifyContent: 'space-between', marginTop: spacing.xs },
  axisText: { color: functional.textDim, fontSize: 12, fontVariant: ['tabular-nums'] },
  bars: { flexDirection: 'row', alignItems: 'flex-end', gap: 6 },
  barSlot: { flex: 1, height: '100%', justifyContent: 'flex-end' },
});

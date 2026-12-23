import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, Line, LinearGradient, Path, Stop } from 'react-native-svg';

import { success } from '../lib/haptics';
import { sunPath, untilText, type PlanEntry } from '../lib/plan';
import { accent, functional, radius, spacing } from '../lib/theme';
import { formatShortTime, formatTime } from '../lib/time';
import { useChangePlanDay } from '../lib/usePlan';
import { Display } from './Display';
import { PLAN_ICON } from './PlanRow';

const TAP = 44;
const NODE = 34;
const NEXT_NODE = 42;
const LABEL = { width: 58, height: 16 };
const NOW = { width: 40, height: 20 };
// Room beside the arc for a node and its time.
const SIDE = 76;
// On a narrow phone the arc keeps this size and shows only the next time.
const MIN_RADIUS = 112;
const TOP = 44;

// Dawn, noon and dusk.
const SKY = ['#FF8A4C', '#FFC56B', '#D8452E'] as const;

interface Props {
  day: string;
  entries: PlanEntry[];
  nowMinute: number;
  next: PlanEntry | undefined;
  onOpen: (entry: PlanEntry) => void;
}

// Your day as the path of the sun: lit up to now, every activity on it at its
// time, and the next one in the middle.
export function SunPath({ day, entries, nowMinute, next, onOpen }: Props) {
  const [width, setWidth] = useState(0);
  return (
    <View style={styles.root} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {width > 0 ? <Arc width={width} entries={entries} nowMinute={nowMinute} next={next} onOpen={onOpen} /> : null}
      <Horizon day={day} entries={entries} nowMinute={nowMinute} next={next} />
    </View>
  );
}

function Arc({ width, entries, nowMinute, next, onOpen }: Omit<Props, 'day'> & { width: number }) {
  const r = Math.max(MIN_RADIUS, width / 2 - SIDE);
  const narrow = r === MIN_RADIUS;
  const cx = width / 2;
  const cy = r + TOP;
  const length = Math.PI * r;
  const { at, now } = sunPath(entries, nowMinute, TAP / length);

  // The point at a fraction of the arc, `out` further from the middle.
  const point = (fraction: number, out = 0) => {
    const angle = Math.PI * (1 - fraction);
    return { x: cx + (r + out) * Math.cos(angle), y: cy - (r + out) * Math.sin(angle) };
  };
  // The same for a box, moved so that its edge, not its middle, is `out` away.
  const box = (fraction: number, out: number, size: { width: number; height: number }) => {
    const angle = Math.PI * (1 - fraction);
    const half = (Math.abs(Math.cos(angle)) * size.width + Math.sin(angle) * size.height) / 2;
    const { x, y } = point(fraction, out + Math.sign(out) * half);
    const left = Math.min(width - size.width, Math.max(0, x - size.width / 2));
    return { left, top: y - size.height / 2, ...size };
  };

  // A very full day has no room for every time; the next one always has it.
  const spacingOnArc = at.length > 1 ? (at[1] - at[0]) * length : TAP;
  const crowded = at.some((p, i) => i > 0 && (p - at[i - 1]) * length < TAP - 1);
  const nodeSize = crowded ? Math.max(18, Math.min(NODE, spacingOnArc - 2)) : NODE;

  const arc = `M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`;
  const lit = { strokeDasharray: [length, length], strokeDashoffset: length * (1 - now) };
  const sun = point(now);
  // Down there the sun is next to its own icon, and its label would run into
  // the middle.
  const labelNow = !narrow && now > 0.12 && now < 0.88;

  return (
    <View style={{ height: cy }}>
      <Svg width={width} height={cy} style={StyleSheet.absoluteFill}>
        <Defs>
          <LinearGradient id="sky" x1={cx - r} y1="0" x2={cx + r} y2="0" gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor={SKY[0]} />
            <Stop offset="0.5" stopColor={SKY[1]} />
            <Stop offset="1" stopColor={SKY[2]} />
          </LinearGradient>
        </Defs>
        <Path d={arc} stroke="url(#sky)" strokeOpacity={0.22} strokeWidth={4} fill="none" />
        {now > 0 ? (
          <>
            <Path d={arc} stroke="url(#sky)" strokeOpacity={0.07} strokeWidth={26} fill="none" {...lit} />
            <Path d={arc} stroke="url(#sky)" strokeOpacity={0.12} strokeWidth={14} fill="none" {...lit} />
            <Path d={arc} stroke="url(#sky)" strokeWidth={6} fill="none" {...lit} />
          </>
        ) : null}
        <Circle cx={sun.x} cy={sun.y} r={17} fill={SKY[1]} fillOpacity={0.14} />
        <Circle cx={sun.x} cy={sun.y} r={12} fill={SKY[1]} fillOpacity={0.3} />
        <Circle cx={sun.x} cy={sun.y} r={7} fill="#FFF1D6" />
        <Line x1={spacing.md} y1={cy - 0.5} x2={width - spacing.md} y2={cy - 0.5} stroke={functional.border} />
      </Svg>

      {next ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Next: ${next.item.title}, ${formatTime(next.minute)}, ${untilText(next.minute, nowMinute)}`}
          accessibilityHint="Change the time"
          onPress={() => onOpen(next)}
          style={({ pressed }) => [styles.middle, { left: cx - r + 26, right: cx - r + 26 }, pressed && styles.pressed]}
        >
          <Display size={24} numberOfLines={1} adjustsFontSizeToFit style={styles.name}>
            {next.item.title}
          </Display>
          <Text style={styles.time} numberOfLines={1} adjustsFontSizeToFit>
            {formatTime(next.minute)}, <Text style={styles.until}>{untilText(next.minute, nowMinute).toLowerCase()}</Text>
          </Text>
        </Pressable>
      ) : (
        <View style={[styles.middle, { left: cx - r + 26, right: cx - r + 26 }]}>
          <Display size={22} style={styles.name}>
            Day complete
          </Display>
          <Text style={styles.time}>Nothing left today</Text>
        </View>
      )}

      {labelNow ? (
        <View style={[styles.now, box(now, -20, NOW)]} pointerEvents="none">
          <Text style={styles.nowText}>Now</Text>
        </View>
      ) : null}

      {entries.map((entry, i) => {
        const isNext = entry === next;
        const { x, y } = point(at[i]);
        const size = isNext ? Math.min(nodeSize + 8, NEXT_NODE) : nodeSize;
        const over = entry.status !== null;
        return (
          <View key={entry.item.id} style={StyleSheet.absoluteFill} pointerEvents="box-none">
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${entry.item.title}, ${formatTime(entry.minute)}${over ? `, ${entry.status}` : ''}`}
              accessibilityHint="Change the time"
              onPress={() => onOpen(entry)}
              style={({ pressed }) => [styles.tap, { left: x - TAP / 2, top: y - TAP / 2 }, pressed && styles.pressed]}
            >
              <View
                style={[
                  styles.node,
                  { width: size, height: size, borderRadius: size / 2 },
                  isNext && styles.nodeNext,
                  entry.status === 'done' && styles.nodeDone,
                ]}
              >
                <Ionicons
                  name={entry.status === 'done' ? 'checkmark' : entry.status === 'skipped' ? 'close' : PLAN_ICON[entry.item.kind]}
                  size={size * 0.52}
                  color={entry.status === 'done' ? accent.onEmber : isNext ? accent.emberBright : functional.textDim}
                />
              </View>
            </Pressable>
            {isNext || !(crowded || narrow) ? (
              <View style={[styles.label, box(at[i], size / 2 + 2, LABEL)]} pointerEvents="none">
                <Text style={[styles.labelText, isNext && styles.labelNext, over && styles.labelOver]} numberOfLines={1} adjustsFontSizeToFit>
                  {formatShortTime(entry.minute)}
                </Text>
              </View>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

// Under the arc: when the day rises and sets, and the tick for what's next.
function Horizon({ day, entries, nowMinute, next }: Omit<Props, 'onOpen'>) {
  const change = useChangePlanDay();
  const { start, end } = sunPath(entries, nowMinute, 0);
  return (
    <View style={styles.horizon}>
      <Edge icon="sunny" color={SKY[0]} minute={start} />
      {next ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Mark ${next.item.title} as done`}
          disabled={change.isPending}
          onPress={() => {
            success();
            change.mutate(
              { item_id: next.item.id, day, status: 'done' },
              { onError: (e) => Alert.alert("Couldn't save", e.message) }
            );
          }}
          style={({ pressed }) => [styles.done, pressed && styles.pressed]}
        >
          <Ionicons name="checkmark" size={18} color={accent.emberBright} />
          <Text style={styles.doneText}>Mark done</Text>
        </Pressable>
      ) : null}
      <Edge icon="moon" color={functional.textDim} minute={end % (24 * 60)} />
    </View>
  );
}

function Edge({ icon, color, minute }: { icon: 'sunny' | 'moon'; color: string; minute: number }) {
  return (
    <View style={styles.edge}>
      <Ionicons name={icon} size={18} color={color} />
      <Text style={styles.edgeText}>{formatShortTime(minute)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  // Edge to edge in its card: the times at both ends need the room.
  root: { marginHorizontal: -spacing.sm },
  middle: { position: 'absolute', bottom: 0, minHeight: 72, alignItems: 'center', justifyContent: 'center', paddingBottom: 8 },
  pressed: { opacity: 0.6 },
  until: { color: accent.emberBright, fontWeight: '700' },
  name: { textAlign: 'center' },
  time: { color: functional.textDim, fontSize: 15, fontWeight: '600', fontVariant: ['tabular-nums'] },
  now: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  nowText: { color: SKY[1], fontSize: 12, fontWeight: '700' },
  tap: { position: 'absolute', width: TAP, height: TAP, alignItems: 'center', justifyContent: 'center' },
  node: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: functional.raised,
    borderWidth: 1.5,
    borderColor: '#4A4A5C',
  },
  nodeNext: { backgroundColor: accent.emberWash, borderColor: accent.emberBright, borderWidth: 2 },
  nodeDone: { backgroundColor: accent.ember, borderColor: accent.ember },
  label: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  labelText: { color: functional.textDim, fontSize: 12, fontWeight: '600', fontVariant: ['tabular-nums'] },
  labelNext: { color: functional.text, fontWeight: '800' },
  labelOver: { color: functional.textFaint },
  horizon: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 60,
    paddingHorizontal: SIDE - 28,
  },
  edge: { width: 56, alignItems: 'center', gap: 2 },
  edgeText: { color: functional.textDim, fontSize: 12, fontWeight: '600' },
  done: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    minHeight: TAP,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.pill,
    backgroundColor: accent.emberWash,
    borderWidth: 1,
    borderColor: accent.emberLine,
  },
  doneText: { color: functional.text, fontSize: 15, fontWeight: '700' },
});

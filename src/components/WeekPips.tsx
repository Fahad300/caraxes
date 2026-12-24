import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';

import { useActiveRoutine } from '../lib/routine';
import { accent, functional } from '../lib/theme';
import type { DayProgress } from '../lib/useWeekProgress';
import { workoutIcon } from '../lib/workoutIcon';
import { ProgressRing } from './ProgressRing';

const SIZE = 46;

// The training week at a glance: what each day trains, and how far it got. The
// ring fills with your sets; a finished day is solid, with a tick.
export function WeekPips({ days }: { days: DayProgress[] }) {
  const routine = useActiveRoutine().data;
  return (
    <View style={styles.row}>
      {days.map((d) => {
        const day = routine?.days.find((r) => r.id === d.key);
        const title = day?.focus ?? day?.name ?? d.label;
        const active = d.isToday || d.loggedSets > 0;
        const icon = (
          <MaterialCommunityIcons
            name={workoutIcon(title)}
            size={24}
            color={d.done ? accent.onEmber : active ? accent.emberBright : functional.textDim}
          />
        );
        return (
          <View
            key={d.key}
            accessible
            accessibilityLabel={`${d.shortLabel}, ${title}: ${d.done ? 'done' : `${d.loggedSets} of ${d.plannedSets} sets`}`}
            style={styles.day}
          >
            {d.done ? (
              <View>
                <View style={styles.done}>{icon}</View>
                <View style={styles.tick}>
                  <Ionicons name="checkmark" size={12} color={accent.emberBright} />
                </View>
              </View>
            ) : (
              <ProgressRing size={SIZE} strokeWidth={3} fraction={d.plannedSets > 0 ? d.loggedSets / d.plannedSets : 0}>
                {icon}
              </ProgressRing>
            )}
            <Text style={[styles.label, d.isToday && styles.labelToday]}>{d.shortLabel}</Text>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-around' },
  day: { alignItems: 'center', gap: 6 },
  done: {
    width: SIZE,
    height: SIZE,
    borderRadius: SIZE / 2,
    backgroundColor: accent.ember,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tick: {
    position: 'absolute',
    right: -4,
    bottom: -4,
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: functional.elevated,
    backgroundColor: functional.raised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: { color: functional.textDim, fontSize: 13, fontWeight: '600' },
  labelToday: { color: functional.text, fontWeight: '800' },
});

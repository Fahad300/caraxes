import { useEffect, useState } from 'react';
import { StyleSheet, Text } from 'react-native';

import { stopwatchColor } from '../../lib/theme';
import { formatDuration } from '../../lib/time';

interface Props {
  startedAt: string | null;
  endedAt: string | null;
  budgetMinutes: number;
}

// Time since the first set. Its own component so the ticking doesn't redraw
// the whole workout.
export function SessionClock({ startedAt, endedAt, budgetMinutes }: Props) {
  const [now, setNow] = useState(() => Date.now());
  const running = !!startedAt && !endedAt;

  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [running]);

  if (!startedAt) return <Text style={styles.text}>{budgetMinutes} min planned</Text>;
  const end = endedAt ? Date.parse(endedAt) : now;
  const seconds = Math.max(0, Math.floor((end - Date.parse(startedAt)) / 1000));
  return <Text style={[styles.text, { color: stopwatchColor(seconds, budgetMinutes) }]}>{formatDuration(seconds)}</Text>;
}

const styles = StyleSheet.create({
  text: { color: stopwatchColor(0, 60), fontSize: 14, fontWeight: '600', fontVariant: ['tabular-nums'] },
});

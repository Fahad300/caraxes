import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { success } from './haptics';
import { cancelScheduledNotification, scheduleRestEndNotification } from './notifications';
import { supabase } from './supabase';
import type { DaySession } from './workout';

// The rest between sets. It is a moment in time, not a counter, and it is saved
// with the workout: leaving the screen, or the app, and coming back finds the
// same rest and the same alert. The alert covers the time the app is asleep.
export function useRestTimer(session: Pick<DaySession, 'id' | 'rest'> | null | undefined) {
  const [endAt, setEndAt] = useState<number | null>(null);
  // Wall-clock reading used to derive secondsLeft; refreshed by the interval
  // and on foregrounding so render never has to call Date.now().
  const [now, setNow] = useState(0);
  // Full length of the running rest, extensions included, for the progress bar.
  const [totalSeconds, setTotalSeconds] = useState(0);
  const alertId = useRef<string | null>(null);
  const sessionId = useRef<string | null>(null);
  // Every start, extension and skip gets a number, so an alert that was still
  // being set up when the rest changed is taken back.
  const turn = useRef(0);
  const picked = useRef(false);

  const secondsLeft = endAt === null ? 0 : Math.max(0, Math.ceil((endAt - now) / 1000));

  // Coming back to a workout picks up the rest that was running.
  useEffect(() => {
    if (!session || picked.current) return;
    picked.current = true;
    sessionId.current ??= session.id;
    const end = session.rest ? Date.parse(session.rest.endsAt) : 0;
    if (!session.rest || turn.current > 0 || end <= Date.now()) return;
    alertId.current = session.rest.alertId;
    setNow(Date.now());
    setEndAt(end);
    setTotalSeconds(session.rest.total);
  }, [session]);

  useEffect(() => {
    if (endAt === null) return;

    const tick = () => {
      const t = Date.now();
      if (t >= endAt) {
        alertId.current = null;
        setEndAt(null);
        success();
      } else {
        setNow(t);
      }
    };

    const interval = setInterval(tick, 1000);
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') tick();
    });
    return () => {
      clearInterval(interval);
      sub.remove();
    };
  }, [endAt]);

  const run = useCallback(async (end: number | null, total: number) => {
    const mine = ++turn.current;
    const old = alertId.current;
    alertId.current = null;
    setNow(Date.now());
    setEndAt(end);
    setTotalSeconds(total);
    const save = async (id: string | null) => {
      if (!sessionId.current) return;
      await supabase
        .from('workout_sessions')
        .update({ rest_ends_at: end === null ? null : new Date(end).toISOString(), rest_total: total, rest_alert_id: id })
        .eq('id', sessionId.current);
    };
    // Saved before the alert is asked for, which can wait on a permission.
    await save(null);
    await cancelScheduledNotification(old).catch(() => {});
    if (end === null) return;
    const id = await scheduleRestEndNotification(Math.max(1, Math.ceil((end - Date.now()) / 1000))).catch(() => null);
    if (mine !== turn.current) {
      await cancelScheduledNotification(id).catch(() => {});
      return;
    }
    alertId.current = id;
    await save(id);
  }, []);

  // `id` is the workout, which the first set of a day has only just made.
  const start = useCallback(
    (seconds: number, id: string) => {
      sessionId.current = id;
      return run(Date.now() + seconds * 1000, seconds);
    },
    [run]
  );
  const extend = useCallback(
    (seconds: number) => run((endAt ?? Date.now()) + seconds * 1000, totalSeconds + seconds),
    [run, endAt, totalSeconds]
  );
  const skip = useCallback(() => run(null, 0), [run]);

  return { secondsLeft, totalSeconds, isActive: endAt !== null, start, extend, skip };
}

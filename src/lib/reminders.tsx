import { useQuery, useQueryClient } from '@tanstack/react-query';
import * as Notifications from 'expo-notifications';
import { router, type Href } from 'expo-router';
import { useEffect, useMemo } from 'react';
import { AppState, Linking, Platform } from 'react-native';

import { asSlot, slotOfItem, type MealSlot } from './meals';
import { count } from './measures';
import { ensureNotificationPermission } from './notifications';
import { REMINDER_PREFIX, comeBackReminder, upcomingReminders, type PlanItem, type PlanKind, type Reminder } from './plan';
import { useReviewReminder } from './trainer/reviewTime';
import { useNow, usePlan } from './usePlan';

// Where each kind of activity is logged.
const HREF: Record<Exclude<PlanKind, 'meal'>, Href | null> = {
  workout: '/workout',
  water: '/water',
  supplements: '/supplements',
  weight: '/weight',
  bedtime: '/bedtime',
  sleep: '/sleep',
  other: null,
};

export const mealHref = (slot: MealSlot, item?: string): Href => ({ pathname: '/meals/meal', params: item ? { slot, item } : { slot } });

export const planHref = (item: PlanItem): Href | null =>
  item.kind === 'meal' ? mealHref(slotOfItem(item), item.id) : HREF[item.kind];

const SUPPORTED = Platform.OS !== 'web';

// One sync at a time, or two could each add what the other just removed.
let queue: Promise<void> = Promise.resolve();

function sync(reminders: Reminder[]) {
  queue = queue
    .then(async () => {
      const wanted = new Map(reminders.map((r) => [r.id, r]));
      for (const { identifier, content } of await Notifications.getAllScheduledNotificationsAsync()) {
        if (!identifier.startsWith(REMINDER_PREFIX)) continue;
        const same = wanted.get(identifier);
        if (same && same.title === content.title && same.body === content.body) wanted.delete(identifier);
        else await Notifications.cancelScheduledNotificationAsync(identifier);
      }
      for (const r of wanted.values()) {
        await Notifications.scheduleNotificationAsync({
          identifier: r.id,
          content: { title: r.title, body: r.body, data: { kind: r.kind, day: r.day, slot: r.slot }, sound: true },
          trigger: r.weekly
            ? {
                type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
                weekday: r.at.getDay() + 1, // 1 = Sunday
                hour: r.at.getHours(),
                minute: r.at.getMinutes(),
              }
            : { type: Notifications.SchedulableTriggerInputTypes.DATE, date: r.at },
        });
      }
    })
    .catch(() => {
      // Tried again on the next change, or when the app is next opened.
    });
}

const PERMISSION_KEY = ['notificationPermission'];

// Whether the phone lets us remind you, and how to change that.
export function useReminderPermission() {
  const queryClient = useQueryClient();
  const { data } = useQuery({
    queryKey: PERMISSION_KEY,
    queryFn: async () => {
      const { status, canAskAgain } = await Notifications.getPermissionsAsync();
      return { granted: status === 'granted', canAsk: canAskAgain };
    },
  });

  // It can be changed in the phone's settings while the app is in the background.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') queryClient.invalidateQueries({ queryKey: PERMISSION_KEY });
    });
    return () => sub.remove();
  }, [queryClient]);

  async function turnOn() {
    if (data?.canAsk) await ensureNotificationPermission();
    else await Linking.openSettings();
    await queryClient.invalidateQueries({ queryKey: PERMISSION_KEY });
  }

  return { granted: data?.granted ?? null, turnOn };
}

// Keeps the phone's waiting notifications equal to your plan, and opens the
// right screen when one is tapped. Mounted once, for as long as the app runs.
export function PlanReminders({ active }: { active: boolean }) {
  return SUPPORTED ? <NativeReminders active={active} /> : null;
}

function NativeReminders({ active }: { active: boolean }) {
  const plan = usePlan();
  const { granted } = useReminderPermission();
  const today = useNow().toDateString();
  const review = useReviewReminder();

  // A new list whenever the plan changes or a new day needs adding at the end.
  const reminders = useMemo(
    () => (active && plan && review !== undefined && today ? [...upcomingReminders(plan, new Date(), { review }), comeBackReminder(new Date())] : active ? null : []),
    [active, plan, review, today]
  );
  useEffect(() => {
    if (granted && reminders) sync(reminders);
  }, [granted, reminders]);

  const response = Notifications.useLastNotificationResponse();
  useEffect(() => {
    if (!active || !response?.notification.request.identifier.startsWith(REMINDER_PREFIX)) return;
    const data = response.notification.request.content.data;
    const kind = data?.kind as Reminder['kind'];
    Notifications.clearLastNotificationResponse();
    count(`reminder:${kind}`);
    if (kind === 'comeback') router.push('/');
    else if (kind === 'review') router.push({ pathname: '/trainer', params: { day: String(data?.day ?? '') } });
    else if (kind === 'meal') {
      const slot = asSlot(data?.slot);
      router.push(slot ? mealHref(slot) : '/meals');
    } else router.push(HREF[kind] ?? '/day');
  }, [active, response]);

  return null;
}

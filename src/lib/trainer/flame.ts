import { useEffect, useSyncExternalStore } from 'react';

// Where the floating Flame goes, and when it steps aside.
export const FLAME_WIDTH = 52;
export const FLAME_HEIGHT = Math.round((FLAME_WIDTH * 4) / 3);

// Room to leave under the last row of a screen, so scrolling to the end always
// clears the Flame: above the tab bar, and on screens without one.
export const FLAME_ROOM_TABS = FLAME_HEIGHT + 30;
export const FLAME_ROOM = FLAME_HEIGHT + 62;

export const TAB_PATHS = ['/', '/plan', '/progress', '/me'];

// Its own screens, a workout in progress, setup, and screens whose main button
// is fixed to the bottom edge.
const AWAY_FROM = ['/trainer', '/workout-session', '/onboarding', '/welcome', '/profile', '/delete-account', '/your-data', '/health', '/privacy', '/meals/foods', '/meals/food'];

export const flameBelongsOn = (path: string) => !AWAY_FROM.some((p) => path === p || path.startsWith(`${p}/`));

// Sheets drawn inside the app (native modals already cover the Flame).
let covers = 0;
const listeners = new Set<() => void>();
const change = (by: number) => {
  covers += by;
  listeners.forEach((notify) => notify());
};

export function useCoverFlame(covering: boolean) {
  useEffect(() => {
    if (!covering) return;
    change(1);
    return () => change(-1);
  }, [covering]);
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export const useFlameCovered = () => useSyncExternalStore(subscribe, () => covers > 0);

// Badges waiting to be shown on screen, oldest first.
import { useSyncExternalStore } from 'react';

import { daysBetween, localDateKey } from './dates';

let waiting: string[] = [];
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};
function become(next: string[]) {
  waiting = next;
  listeners.forEach((notify) => notify());
}

export const useParty = () => useSyncExternalStore(subscribe, () => waiting, () => waiting);
export const celebrate = (ids: string[]) => become([...waiting, ...ids.filter((id) => !waiting.includes(id))]);
export const partyDone = () => become(waiting.slice(1));

// Only what you just did. A badge found in old logs, after an update or a
// restored backup, is kept without a fuss.
export const isFresh = (earnedOn: string, today = localDateKey(new Date())) => daysBetween(earnedOn, today) <= 1;

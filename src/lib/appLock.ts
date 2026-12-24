// Whether the app is locked. The choice belongs to this phone, so it is not in
// your data or a backup.
import { useSyncExternalStore } from 'react';

import { onReturn, opens, type LockState } from './lockRule';
import { LOCK_AVAILABLE, askPhone } from './phoneLock';

const KEPT_AS = 'caraxes:lock';

function kept(): boolean {
  try {
    return LOCK_AVAILABLE && localStorage.getItem(KEPT_AS) === 'on';
  } catch {
    return false;
  }
}

let on = kept();
let state: LockState = on ? 'locked' : 'open';
let leftAt: number | null = null;
let asking = false;

const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};
const tell = () => listeners.forEach((notify) => notify());
function become(next: LockState) {
  if (next === state) return;
  state = next;
  tell();
}

export const useLockState = () => useSyncExternalStore(subscribe, () => state, () => state);
export const useLockOn = () => useSyncExternalStore(subscribe, () => on, () => on);

// The screen is covered on the way out, so nothing shows for a moment on the way
// back in.
export function left() {
  if (!on) return;
  leftAt = Date.now();
  if (state === 'open') become('covered');
}

export function returned(inWorkout: boolean) {
  if (leftAt === null) return;
  const away = Date.now() - leftAt;
  leftAt = null;
  become(on ? onReturn(state, away, inWorkout) : 'open');
}

export async function unlock(): Promise<void> {
  if (asking) return;
  asking = true;
  try {
    if (opens(await askPhone('Open Caraxes'))) become('open');
  } finally {
    asking = false;
  }
}

// Turning it on asks once, so it can never be on without a way in. Turning it
// off asks too: it would be no lock otherwise. Returns what went wrong, if anything.
export async function setLock(next: boolean): Promise<string | null> {
  const answer = await askPhone(next ? 'Turn on the lock' : 'Turn off the lock');
  if (next && answer === 'no-passcode') return 'Set a passcode in your iPhone’s Settings first, then turn this on.';
  if (!opens(answer)) return null;
  if (next) localStorage.setItem(KEPT_AS, 'on');
  else localStorage.removeItem(KEPT_AS);
  on = next;
  tell();
  return null;
}

// With everything else that is erased.
export function forgetLock() {
  localStorage.removeItem(KEPT_AS);
  on = false;
  leftAt = null;
  state = 'open';
  tell();
}

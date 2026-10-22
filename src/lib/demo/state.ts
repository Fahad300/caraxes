// Test mode (a.k.a. the admin back gate). While active, the app talks to an
// in-memory fake backend instead of Supabase and is signed in as a throwaway
// user. Nothing is saved: a restart, signing out, or deleting the account
// discards it all.
//
// DEV-ONLY: it can only be entered when __DEV__ is true, so it cannot work in
// a release build. Remove this folder, the button, and the proxy in
// lib/supabase.ts once testing is done.
import type { Session } from '@supabase/supabase-js';

import { fakeSupabase, setAccountDeletedHandler } from './fakeClient';
import { DEMO_USER_ID, resetStore } from './store';

export { DEMO_USER_ID };

let active = false;
const listeners = new Set<(active: boolean) => void>();

export const isDemo = () => active;

export function subscribeDemo(listener: (active: boolean) => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

// Drafts and flags the app keeps in local storage for the signed-in user would
// otherwise survive a "wipe", so clear the ones keyed to the test user.
function clearLocalLeftovers() {
  try {
    localStorage.removeItem(`caraxes:onboarding-draft:${DEMO_USER_ID}`);
    localStorage.removeItem(`caraxes:seeded:${DEMO_USER_ID}`);
  } catch {
    // best effort
  }
}

function setActive(next: boolean) {
  active = next;
  for (const listener of listeners) listener(next);
}

export function enterDemo() {
  if (!__DEV__) throw new Error('Test mode is only available in development builds.');
  resetStore();
  clearLocalLeftovers();
  setActive(true);
}

export function exitDemo() {
  resetStore();
  clearLocalLeftovers();
  setActive(false);
}

// Signing out (or deleting the account) leaves test mode.
fakeSupabase.auth.signOut = async () => {
  exitDemo();
  return { error: null };
};
setAccountDeletedHandler(exitDemo);

export const DEMO_SESSION = {
  access_token: 'demo',
  refresh_token: 'demo',
  token_type: 'bearer',
  expires_in: 3600,
  expires_at: 4102444800, // 2100-01-01; the fake never expires
  user: {
    id: DEMO_USER_ID,
    aud: 'authenticated',
    role: 'authenticated',
    email: 'test-mode@caraxes.local',
    app_metadata: {},
    user_metadata: {},
    created_at: new Date().toISOString(),
  },
} as unknown as Session;

export { fakeSupabase };

import type { Session } from '@supabase/supabase-js';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';

import { DEMO_SESSION, isDemo, subscribeDemo } from './demo/state';
import { queryClient } from './queryClient';
import { supabase } from './supabase';

type AuthState = {
  session: Session | null;
  // True until the stored session (if any) has been read from storage.
  isLoading: boolean;
  // TEST MODE (dev-only, temporary): signed in to the in-memory fake backend.
  isDemo: boolean;
};

const AuthContext = createContext<AuthState>({ session: null, isLoading: true, isDemo: false });

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [demo, setDemo] = useState(isDemo());

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      // Don't let a late "no stored session" answer undo test mode.
      if (!isDemo()) setSession(data.session);
      setIsLoading(false);
    });
    const { data } = supabase.auth.onAuthStateChange((event, next) => {
      if (isDemo()) return;
      // The cache holds one account's rows; never let the next sign-in see it.
      if (event === 'SIGNED_OUT') queryClient.clear();
      setSession(next);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  // Entering or leaving test mode swaps the whole backend, so start from an
  // empty cache either way.
  useEffect(
    () =>
      subscribeDemo((active) => {
        queryClient.clear();
        setDemo(active);
        setSession(active ? DEMO_SESSION : null);
        setIsLoading(false);
      }),
    []
  );

  // Token refresh runs on a timer the OS suspends in the background, so tie
  // it to the app being foregrounded.
  useEffect(() => {
    supabase.auth.startAutoRefresh();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') supabase.auth.startAutoRefresh();
      else supabase.auth.stopAutoRefresh();
    });
    return () => {
      sub.remove();
      supabase.auth.stopAutoRefresh();
    };
  }, []);

  return <AuthContext.Provider value={{ session, isLoading, isDemo: demo }}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);

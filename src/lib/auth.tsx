import type { Session } from '@supabase/supabase-js';
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';

import { flush, hydrateStore, StoreError } from './local/store';
import { LOCAL_SESSION } from './local/session';
import { queryClient } from './queryClient';

type AuthState = {
  session: Session | null;
  // True until the on-device data has been loaded.
  isLoading: boolean;
  // Why it couldn't be, and what to do once that is settled.
  problem: StoreError | null;
  retry: () => void;
};

const AuthContext = createContext<AuthState>({ session: null, isLoading: true, problem: null, retry: () => {} });

export function AuthProvider({ children }: { children: ReactNode }) {
  const [isLoading, setIsLoading] = useState(true);
  const [problem, setProblem] = useState<StoreError | null>(null);

  const load = useCallback(() => {
    hydrateStore().then(
      () => {
        setProblem(null);
        setIsLoading(false);
        void queryClient.invalidateQueries();
      },
      (e: StoreError) => setProblem(e)
    );
  }, []);

  useEffect(() => {
    load();
    // Going to the background and coming back are both good moments to write
    // whatever a full or busy phone turned down before.
    const sub = AppState.addEventListener('change', () => void flush());
    return () => sub.remove();
  }, [load]);

  return (
    <AuthContext.Provider value={{ session: isLoading ? null : LOCAL_SESSION, isLoading, problem, retry: load }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);

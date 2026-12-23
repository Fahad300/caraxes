import type { Session } from '@supabase/supabase-js';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

import { hydrateStore } from './local/store';
import { LOCAL_SESSION } from './local/session';

type AuthState = {
  session: Session | null;
  // True until the on-device data has been loaded.
  isLoading: boolean;
};

const AuthContext = createContext<AuthState>({ session: null, isLoading: true });

export function AuthProvider({ children }: { children: ReactNode }) {
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    hydrateStore().then(() => setIsLoading(false));
  }, []);

  return (
    <AuthContext.Provider value={{ session: isLoading ? null : LOCAL_SESSION, isLoading }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);

import 'expo-sqlite/localStorage/install';
import { createClient } from '@supabase/supabase-js';

import type { Database } from './database.types';
import { fakeSupabase, isDemo } from './demo/state';

// Only the publishable key belongs in the app: it is visible to anyone who
// has the bundle, and row-level security on every table is what protects the
// data. Never put a service-role key or any other secret in an
// EXPO_PUBLIC_ variable.
const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

if (!supabaseUrl || !supabaseKey) {
  throw new Error(
    'Missing Supabase config. Copy .env.example to .env.local, fill in EXPO_PUBLIC_SUPABASE_URL and ' +
      'EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY, then restart `npx expo start`. See supabase/README.md.'
  );
}

const realClient = createClient<Database>(supabaseUrl, supabaseKey, {
  auth: {
    storage: localStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false, // no URL to read a session from on mobile
  },
});

// TEST MODE (dev-only, temporary): while test mode is active every call goes
// to an in-memory fake instead of the real project. isDemo() can only become
// true in a development build; see lib/demo/state.ts. Remove with the rest of
// test mode once testing is done.
export const supabase = new Proxy(realClient, {
  get(target, prop) {
    const source = (isDemo() ? fakeSupabase : target) as unknown as Record<string | symbol, unknown>;
    const value = source[prop];
    return typeof value === 'function' ? value.bind(source) : value;
  },
});

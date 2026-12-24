// There is no cloud account yet, so the app always runs as this one fixed
// local identity. Kept Session-shaped so the rest of the app (which expects
// session.user.id) needs no changes, and so a future real sign-in can drop in
// without touching callers.
import type { Session } from '@supabase/supabase-js';

import { LOCAL_USER_ID } from './schema';

export { LOCAL_USER_ID };

export const LOCAL_SESSION = {
  access_token: 'local',
  refresh_token: 'local',
  token_type: 'bearer',
  expires_in: 3600,
  expires_at: 4102444800, // 2100-01-01; never expires
  user: {
    id: LOCAL_USER_ID,
    aud: 'authenticated',
    role: 'authenticated',
    email: 'local@caraxes.app',
    app_metadata: {},
    user_metadata: {},
    created_at: new Date().toISOString(),
  },
} as unknown as Session;

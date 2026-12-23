// The app's data backend. Everything is local-only for now (see lib/local/) —
// no cloud project is wired up yet. This indirection is what will let a real
// Supabase sync layer replace it later without touching any call site below.
//
// localClient only implements the subset of the Supabase client this app
// calls, so it's cast to the real, `Database`-typed shape here rather than
// in every caller - that's what gives `.from('table').select()` results
// their column types everywhere else in the app.
import type { SupabaseClient } from '@supabase/supabase-js';

import type { Database } from './database.types';
import { localClient } from './local/client';

export const supabase = localClient as unknown as SupabaseClient<Database>;

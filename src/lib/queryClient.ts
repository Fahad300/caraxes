import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query';

import { recordError } from './errorLog';

// One client for the whole app. Every screen reads through it, which is what
// lets a log on one tab show up on the others without a reload.
export const queryClient: QueryClient = new QueryClient({
  queryCache: new QueryCache({ onError: (e, query) => recordError(`read ${String(query.queryKey[0])}`, e) }),
  // Streaks, levels and records are worked out from every kind of log, so any
  // successful write makes them stale. Only what changed is read again (logs.ts).
  mutationCache: new MutationCache({
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['history'] });
    },
    onError: (e, _variables, _context, mutation) => recordError(`write ${String(mutation.options.mutationKey?.[0] ?? '')}`.trim(), e),
  }),
  defaultOptions: {
    queries: {
      // Data is the user's own and changes only through this app, so a short
      // stale window avoids refetch storms when switching tabs.
      staleTime: 30_000,
      retry: 2,
    },
  },
});

// What went wrong, kept on this phone so it can be sent along when you ask for
// help. Nothing leaves the phone by itself.
import { supabase } from './supabase';

const KEPT = 200;
const LONGEST = 400;
let last = '';

export function recordError(place: string, error: unknown) {
  const text = error instanceof Error ? `${error.name}: ${error.message}` : String((error as { message?: unknown })?.message ?? error);
  const message = text.slice(0, LONGEST);
  // The same trouble over and over is one line, not two hundred.
  if (last === place + message) return;
  last = place + message;
  void (async () => {
    try {
      await supabase.from('app_errors').insert({ place, message });
      const { data } = await supabase.from('app_errors').select('id').order('at', { ascending: false });
      for (const old of (data ?? []).slice(KEPT)) await supabase.from('app_errors').delete().eq('id', old.id);
    } catch {
      // The log itself failing must never surface.
    }
  })();
}

type Handler = (error: unknown, isFatal?: boolean) => void;

// Errors nothing else caught. Mounted from the root layout, once.
export function watchErrors() {
  const utils = (globalThis as { ErrorUtils?: { getGlobalHandler: () => Handler; setGlobalHandler: (h: Handler) => void } }).ErrorUtils;
  if (!utils) return;
  const before = utils.getGlobalHandler();
  utils.setGlobalHandler((error, isFatal) => {
    recordError(isFatal ? 'crash' : 'app', error);
    before(error, isFatal);
  });
}

import { useMutation, useQueryClient } from '@tanstack/react-query';
import * as Clipboard from 'expo-clipboard';

import { useAuth } from './auth';
import { invalidateWeight } from './data';
import { missingFrom, readHealth, type FromHealth } from './health';
import { supabase } from './supabase';

async function days(table: 'sleep_logs' | 'weight_entries'): Promise<string[]> {
  const { data, error } = await supabase.from(table).select('logged_on');
  if (error) throw error;
  return data.map((r) => r.logged_on);
}

const onlyNew = async (found: FromHealth) => missingFrom(found, await days('sleep_logs'), await days('weight_entries'));

// What the Shortcut left on the clipboard, less the days you logged already.
// Nothing is saved yet.
export function useReadHealth() {
  return useMutation({
    mutationFn: async () => {
      const text = await Clipboard.getStringAsync();
      if (!text.trim()) throw new Error('There is nothing to read yet. Run the Shortcut first, then come back.');
      const found = readHealth(text);
      return { fresh: await onlyNew(found), found: found.nights.length + found.weighIns.length };
    },
  });
}

export function useAddHealth() {
  const { session } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (chosen: FromHealth) => {
      const user_id = session?.user.id ?? '';
      const { nights, weighIns } = await onlyNew(chosen);
      if (nights.length) {
        const { error } = await supabase.from('sleep_logs').insert(nights.map((n) => ({ user_id, ...n })));
        if (error) throw error;
      }
      if (weighIns.length) {
        const { error } = await supabase.from('weight_entries').insert(weighIns.map((w) => ({ user_id, ...w })));
        if (error) throw error;
      }
      await Clipboard.setStringAsync('').catch(() => {}); // your numbers don't stay there
      return nights.length + weighIns.length;
    },
    onSettled: () => Promise.all([queryClient.invalidateQueries({ queryKey: ['sleepLogs'] }), invalidateWeight(queryClient)]),
  });
}

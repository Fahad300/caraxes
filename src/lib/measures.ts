// A few counts of how the app is used, to tell what is worth improving. They
// stay on this phone and hold numbers only: never a food, a weight or a word of
// the chat. You see them under Your data.
import { todayKey } from './data';
import { supabase } from './supabase';

// Counts can never hold up or break what they count.
let queue: Promise<unknown> = Promise.resolve();

export function count(name: string, amount = 0) {
  queue = queue
    .then(async () => {
      const day = todayKey();
      const { data } = await supabase.from('app_counts').select('times, total').eq('day', day).eq('name', name).maybeSingle();
      await supabase
        .from('app_counts')
        .upsert({ day, name, times: (data?.times ?? 0) + 1, total: (data?.total ?? 0) + amount }, { onConflict: 'day,name' });
    })
    .catch(() => {});
}

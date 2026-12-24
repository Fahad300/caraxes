import { supabase } from './supabase';
import type { Count } from './usageSummary';

export { summaryOf } from './usageSummary';

export async function readUsage(): Promise<{ counts: Count[]; errors: number }> {
  const [counts, errors] = await Promise.all([
    supabase.from('app_counts').select('day, name, times, total'),
    supabase.from('app_errors').select('id'),
  ]);
  if (counts.error) throw counts.error;
  return { counts: counts.data ?? [], errors: errors.data?.length ?? 0 };
}

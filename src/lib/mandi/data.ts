import { createSupabasePublicClient, createSupabaseServerClient, getSupabaseConfig } from '@/lib/supabase/server';
import { kolkataDate, type Mandi, type MandiRate } from './model';

export const rateColumns = 'id,mandi_id,rate_date,updated_at';

export function earliestRateDate() {
  return kolkataDate(new Date(Date.now() - 29 * 86_400_000));
}

export async function readMandis(includeInactive = false) {
  if (!getSupabaseConfig()) return null;
  const client = includeInactive ? await createSupabaseServerClient() : createSupabasePublicClient();
  const query = client.from('mandis').select('*').order('name');
  const { data, error } = await (includeInactive ? query : query.eq('active', true));
  if (error) return null;
  return (data ?? []) as Mandi[];
}

export async function readRates(mandiIds: string[], date?: string) {
  if (!getSupabaseConfig() || mandiIds.length === 0) return [];
  const client = await createSupabaseServerClient();
  let query = client.from('mandi_rates').select(rateColumns).in('mandi_id', mandiIds)
    .gte('rate_date', earliestRateDate()).lte('rate_date', kolkataDate()).order('rate_date', { ascending: false });
  if (date) query = query.eq('rate_date', date);
  const { data } = await query;
  return (data ?? []) as MandiRate[];
}

export async function readRatesForDate(date: string) {
  if (!getSupabaseConfig() || date !== kolkataDate()) return [];
  const { data, error } = await createSupabasePublicClient().from('mandi_rates').select(rateColumns)
    .eq('rate_date', date).order('updated_at', { ascending: false });
  if (error) return [];
  return (data ?? []) as MandiRate[];
}

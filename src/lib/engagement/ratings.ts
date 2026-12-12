import { createSupabasePublicClient } from '@/lib/supabase/server';

export async function ratingSummaries(kind: 'farmer' | 'shop', ids: string[]) {
  const summaries = new Map<string, { average: number; count: number }>();
  if (!ids.length) return summaries;

  const client = createSupabasePublicClient();
  const { data } = await client.rpc('marketplace_rating_summary', {
    farmer_ids: kind === 'farmer' ? ids : [],
    shop_ids: kind === 'shop' ? ids : [],
  });
  for (const record of data ?? []) {
    summaries.set(record.target_id, { average: Number(record.average_rating), count: Number(record.review_count) });
  }
  return summaries;
}

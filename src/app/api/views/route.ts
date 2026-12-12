import { asUuid } from '@/lib/mandi/model';
import { createSupabasePublicClient, getSupabaseConfig } from '@/lib/supabase/server';

export async function POST(request: Request) {
  if (request.headers.get('sec-fetch-site') !== 'same-origin') return new Response(null, { status: 403 });
  if (!getSupabaseConfig()) return new Response(null, { status: 503 });
  const url = new URL(request.url);
  const id = asUuid(url.searchParams.get('id'));
  const kind = url.searchParams.get('kind');
  if (!id || (kind !== 'farmer' && kind !== 'seed' && kind !== 'shop')) return new Response(null, { status: 400 });
  const client = createSupabasePublicClient();
  const { error } = await client.rpc('record_marketplace_view', { resource_kind: kind, resource_id: id });
  return new Response(null, { status: error ? 503 : 204 });
}

import { createSupabaseServerClient, getSupabaseConfig } from '@/lib/supabase/server';
import { earliestRateDate } from '@/lib/mandi/data';
import { asUuid, kolkataDate } from '@/lib/mandi/model';

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = asUuid((await params).id);
  if (!id || !getSupabaseConfig()) return new Response(null, { status: 404 });
  const client = await createSupabaseServerClient();
  const { data: photo } = await client.from('mandi_rates').select('photo_path,rate_date,mandis!inner(active)')
    .eq('id', id).eq('mandis.active', true).gte('rate_date', earliestRateDate()).lte('rate_date', kolkataDate()).maybeSingle();
  if (!photo) return new Response(null, { status: 404 });

  const { data: image } = await client.storage.from('mandi-photos').download(photo.photo_path);
  if (!image || !['image/jpeg', 'image/png', 'image/webp'].includes(image.type)) return new Response(null, { status: 404 });

  const headers = new Headers({ 'Content-Type': image.type, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
  if (new URL(request.url).searchParams.get('download') === '1') {
    headers.set('Content-Disposition', `attachment; filename="mandi-${photo.rate_date}.${photo.photo_path.split('.').at(-1)}"`);
  }
  return new Response(image, { headers });
}

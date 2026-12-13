import { asUuid } from '@/lib/mandi/model';
import { createSupabasePublicClient, getSupabaseConfig } from '@/lib/supabase/server';

const maps = {
  farmer: { table: 'farmer_profiles', bucket: 'farmer-photos' },
  seed: { table: 'seed_listings', bucket: 'seed-photos' },
  shop: { table: 'shops', bucket: 'shop-photos' },
  product: { table: 'shop_products', bucket: 'product-photos' },
} as const;

function missing() {
  return new Response(null, { status: 404 });
}

export async function GET(_request: Request, { params }: { params: Promise<{ kind: string; id: string }> }) {
  const { kind, id } = await params;
  if ((kind !== 'gallery' && !Object.hasOwn(maps, kind)) || !asUuid(id) || !getSupabaseConfig()) return missing();
  const client = createSupabasePublicClient();
  const asset = kind === 'gallery'
    ? await client.from('marketplace_photos').select('photo_path,seed_id').eq('id', id).maybeSingle()
    : await client.from(maps[kind as keyof typeof maps].table).select('photo_path').eq('id', id).maybeSingle();
  const assetData = asset.data;
  if (!assetData?.photo_path) return missing();
  const photoPath = assetData.photo_path;
  const bucket = kind === 'gallery'
    ? ('seed_id' in assetData && assetData.seed_id ? 'seed-photos' : 'product-photos')
    : maps[kind as keyof typeof maps].bucket;
  const download = await client.storage.from(bucket).download(photoPath);
  const blob = download.data;
  if (!blob) return missing();
  if (!['image/jpeg','image/png','image/webp'].includes(blob.type)) return missing();
  return new Response(blob, { headers: {
    'Content-Type': blob.type, 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff',
  } });
}

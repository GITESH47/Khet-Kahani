import { createSupabasePublicClient } from '@/lib/supabase/server';

export type GalleryPhoto = { id: string; seed_id: string | null; product_id: string | null };

export async function galleryPhotos(kind: 'seed' | 'product', ids: string[]) {
  if (!ids.length) return [] as GalleryPhoto[];
  const client = createSupabasePublicClient();
  const { data } = await client.from('marketplace_photos').select('id,seed_id,product_id')
    .in(`${kind}_id`, ids).order('created_at');
  return (data ?? []) as GalleryPhoto[];
}

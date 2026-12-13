import { readAccount } from '@/lib/auth/session';
import { asUuid } from '@/lib/mandi/model';

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = asUuid((await params).id);
  const account = id ? await readAccount() : null;
  if (!id || !account?.role) return new Response(null, { status: 404 });
  const { data } = await account.client.from('marketplace_photos').select('photo_path,seed_id')
    .eq('id', id).eq('owner_id', account.user.id).maybeSingle();
  if (!data) return new Response(null, { status: 404 });
  const { data: blob } = await account.client.storage.from(data.seed_id ? 'seed-photos' : 'product-photos').download(data.photo_path);
  if (!blob || !['image/jpeg', 'image/png', 'image/webp'].includes(blob.type)) return new Response(null, { status: 404 });
  return new Response(blob, { headers: { 'Content-Type': blob.type, 'Cache-Control': 'private, no-store' } });
}

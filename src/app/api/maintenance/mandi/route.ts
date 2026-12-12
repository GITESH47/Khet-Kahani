import { timingSafeEqual } from 'node:crypto';
import { cleanupMandiPhotos } from '@/lib/mandi/cleanup';

export async function POST(request: Request) {
  const secret = process.env.MANDI_CLEANUP_SECRET;
  if (!secret || secret.length < 32) return new Response(null, { status: 503 });
  const provided = Buffer.from(request.headers.get('authorization') ?? '');
  const expected = Buffer.from(`Bearer ${secret}`);
  if (provided.length !== expected.length || !timingSafeEqual(provided, expected)) return new Response(null, { status: 401 });

  const result = await cleanupMandiPhotos();
  if (!result) return Response.json({ status: 'failed' }, { status: 503 });
  console.info('Mandi retention cleanup', result);
  return Response.json(result);
}

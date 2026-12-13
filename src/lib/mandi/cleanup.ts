import { supabaseRequestOptions } from '@/lib/supabase/request-options';
import { createClient } from '@supabase/supabase-js';
import { getSupabaseConfig } from '@/lib/supabase/server';
import { readSupabaseSecretKeyFromEnvironment } from '@/lib/supabase/config';

export async function cleanupMandiPhotos() {
  const config = getSupabaseConfig();
  const key = readSupabaseSecretKeyFromEnvironment();
  if (!config || !key) return null;

  const client = createClient(config.url, key, { ...supabaseRequestOptions(config.url), auth: { persistSession: false, autoRefreshToken: false } });
  const { data: expired, error } = await client.rpc('expire_mandi_rates');
  if (error) return null;

  const { data: queued, error: queueError } = await client.from('mandi_photo_cleanup')
    .select('photo_path').order('queued_at').limit(100);
  if (queueError) return null;
  const paths = (queued ?? []).map(({ photo_path }) => photo_path);
  if (!paths.length) return { expired, cleaned: 0 };
  const { error: removeError } = await client.storage.from('mandi-photos').remove(paths);
  if (removeError) return null;
  const { error: deleteError } = await client.from('mandi_photo_cleanup').delete().in('photo_path', paths);
  if (deleteError) return null;
  return { expired, cleaned: paths.length };
}

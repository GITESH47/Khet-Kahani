export function readSupabaseConfig(url?: string, key?: string) {
  if (!url?.trim() || !key?.trim()) return null;
  const endpoint = new URL(url);
  if (!['http:', 'https:'].includes(endpoint.protocol) || endpoint.username || endpoint.password) {
    throw new Error('Invalid Supabase URL');
  }
  if (!key.startsWith('sb_publishable_')) {
    throw new Error('Use a Supabase publishable key for the public configuration');
  }
  return { url: endpoint.origin, key };
}


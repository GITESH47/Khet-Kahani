import { supabaseRequestOptions } from '@/lib/supabase/request-options';
import { createClient } from '@supabase/supabase-js';
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { readSupabaseConfig } from './config';

export function getSupabaseConfig() {
  const config = readSupabaseConfig(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  );
  return config;
}

export async function createSupabaseServerClient(writable = false) {
  const config = getSupabaseConfig();
  if (!config) throw new Error('Supabase is not configured');

  const store = await cookies();
  return createServerClient(config.url, config.key, {
    ...supabaseRequestOptions(config.url),
    cookieOptions: { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production' },
    cookies: {
      getAll: () => store.getAll(),
      setAll: (changes) => {
        if (!writable) return;
        for (const { name, value, options } of changes) store.set(name, value, options);
      },
    },
  });
}


export function createSupabasePublicClient() {
  const config = getSupabaseConfig();
  if (!config) throw new Error('Supabase is not configured');
  return createClient(config.url, config.key, { ...supabaseRequestOptions(config.url), auth: { persistSession: false, autoRefreshToken: false } });
}

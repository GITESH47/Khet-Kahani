import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { readSupabaseConfig } from './config';

export async function createSupabaseServerClient() {
  const config = readSupabaseConfig(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  );
  if (!config) throw new Error('Supabase is not configured');

  const store = await cookies();
  return createServerClient(config.url, config.key, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (changes) => {
        for (const { name, value, options } of changes) store.set(name, value, options);
      },
    },
  });
}


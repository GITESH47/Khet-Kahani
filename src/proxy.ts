import { supabaseRequestOptions } from '@/lib/supabase/request-options';
import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { readSupabaseConfigFromEnvironment } from '@/lib/supabase/config';
import { hasSupabaseAuthCookie } from '@/lib/supabase/cookies';

export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  const hasSession = hasSupabaseAuthCookie(request.cookies.getAll());
  if (!hasSession) return response;

  const config = readSupabaseConfigFromEnvironment();
  if (!config) return response;
  const client = createServerClient(config.url, config.key, {
    ...supabaseRequestOptions(config.url),
    cookieOptions: { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production' },
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (cookies) => {
        for (const { name, value } of cookies) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookies) response.cookies.set(name, value, options);
        response.headers.set('Cache-Control', 'private, no-store');
      },
    },
  });
  await client.auth.getClaims();
  return response;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|branding/|favicon.ico).*)'],
};

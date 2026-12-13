import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  readSupabaseConfig,
  readSupabaseConfigFromEnvironment,
  readSupabaseSecretKey,
  readSupabaseSecretKeyFromEnvironment,
} from '../src/lib/supabase/config';
import { passwordAuthReady } from '../src/lib/auth/server-password';

function legacyKey(role: 'anon' | 'service_role') {
  const encode = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url');
  return `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode({ role })}.signature`;
}

afterEach(() => vi.unstubAllEnvs());

describe('Supabase API key configuration', () => {
  it('accepts only a public key in the user-session client', () => {
    expect(readSupabaseConfig('https://example.supabase.co', 'sb_publishable_public'))
      .toEqual({ url: 'https://example.supabase.co', key: 'sb_publishable_public' });
    expect(readSupabaseConfig('https://example.supabase.co', legacyKey('anon'))?.key).toBe(legacyKey('anon'));
    expect(readSupabaseConfig('https://example.supabase.co', legacyKey('service_role'))).toBeNull();
    expect(readSupabaseConfig('https://example.supabase.co', 'sb_secret_private')).toBeNull();
  });

  it('supports the documented key names and existing Supabase legacy aliases', () => {
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', '');
    vi.stubEnv('SUPABASE_URL', 'https://legacy-project.supabase.co');
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY', '');
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY', legacyKey('anon'));
    vi.stubEnv('SUPABASE_PUBLISHABLE_KEY', '');
    vi.stubEnv('SUPABASE_ANON_KEY', '');
    vi.stubEnv('SUPABASE_SECRET_KEY', '');
    vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', legacyKey('service_role'));

    expect(readSupabaseConfigFromEnvironment()).toEqual({
      url: 'https://legacy-project.supabase.co', key: legacyKey('anon'),
    });
    expect(readSupabaseSecretKeyFromEnvironment()).toBe(legacyKey('service_role'));
  });

  it('reads unprefixed public configuration at server runtime', () => {
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', '');
    vi.stubEnv('SUPABASE_URL', 'https://runtime-project.supabase.co');
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY', '');
    vi.stubEnv('SUPABASE_PUBLISHABLE_KEY', 'sb_publishable_runtime');

    expect(readSupabaseConfigFromEnvironment()).toEqual({
      url: 'https://runtime-project.supabase.co', key: 'sb_publishable_runtime',
    });
  });

  it('prefers valid modern keys and ignores invalid server-key formats', () => {
    expect(readSupabaseSecretKey('sb_secret_server')).toBe('sb_secret_server');
    expect(readSupabaseSecretKey('sb_publishable_public')).toBeNull();
    vi.stubEnv('SUPABASE_SECRET_KEY', 'sb_secret_modern');
    vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', legacyKey('service_role'));
    expect(readSupabaseSecretKeyFromEnvironment()).toBe('sb_secret_modern');
  });
});

it('does not enable password login or registration when their server secrets are missing', () => {
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://auth-project.supabase.co');
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY', 'sb_publishable_public');
  vi.stubEnv('SUPABASE_SECRET_KEY', 'sb_secret_server');
  vi.stubEnv('CAPTCHA_SECRET', '');
  vi.stubEnv('ACCOUNT_RECOVERY_SECRET', '');

  expect(passwordAuthReady()).toBe(false);
  vi.stubEnv('CAPTCHA_SECRET', 'a'.repeat(32));
  expect(passwordAuthReady()).toBe(true);
  expect(passwordAuthReady(true)).toBe(false);
  vi.stubEnv('ACCOUNT_RECOVERY_SECRET', 'b'.repeat(32));
  expect(passwordAuthReady(true)).toBe(true);
});

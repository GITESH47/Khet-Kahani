type JsonObject = Record<string, unknown>;

function decodeJwtObject(segment: string): JsonObject | null {
  if (!/^[A-Za-z0-9_-]+$/.test(segment)) return null;
  try {
    const base64 = segment.replace(/-/g, '+').replace(/_/g, '/');
    const binary = atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, '='));
    const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
    const decoded: unknown = JSON.parse(new TextDecoder().decode(bytes));
    return decoded && typeof decoded === 'object' && !Array.isArray(decoded) ? decoded as JsonObject : null;
  } catch {
    return null;
  }
}

function legacyKeyHasRole(value: string, role: 'anon' | 'service_role') {
  const parts = value.split('.');
  if (parts.length !== 3 || !parts[2]) return false;
  const header = decodeJwtObject(parts[0]);
  const payload = decodeJwtObject(parts[1]);
  return header?.alg === 'HS256' && header.typ === 'JWT' && payload?.role === role;
}

export function isSupabasePublishableKey(value: string | undefined): value is string {
  const key = value?.trim();
  return Boolean(key && (key.startsWith('sb_publishable_') || legacyKeyHasRole(key, 'anon')));
}

export function readSupabaseSecretKey(value: string | undefined): string | null {
  const key = value?.trim();
  return key && (key.startsWith('sb_secret_') || legacyKeyHasRole(key, 'service_role')) ? key : null;
}

export function readSupabaseSecretKeyFromEnvironment(): string | null {
  return readSupabaseSecretKey(process.env.SUPABASE_SECRET_KEY)
    ?? readSupabaseSecretKey(process.env.SUPABASE_SERVICE_ROLE_KEY);
}

export function readSupabaseConfig(url?: string, key?: string) {
  const endpointValue = url?.trim();
  const publicKey = key?.trim();
  if (!endpointValue || !isSupabasePublishableKey(publicKey)) return null;

  let endpoint: URL;
  try {
    endpoint = new URL(endpointValue);
  } catch {
    return null;
  }
  if (!['http:', 'https:'].includes(endpoint.protocol) || endpoint.username || endpoint.password) return null;
  return { url: endpoint.origin, key: publicKey };
}

export function readSupabaseConfigFromEnvironment() {
  const urls = [process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_URL].filter(Boolean);
  const keys = [process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, process.env.SUPABASE_PUBLISHABLE_KEY,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, process.env.SUPABASE_ANON_KEY].filter(Boolean);

  for (const url of urls) {
    for (const key of keys) {
      const config = readSupabaseConfig(url, key);
      if (config) return config;
    }
  }
  return null;
}

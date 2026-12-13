import { createSupabasePublicClient, getSupabaseConfig } from '@/lib/supabase/server';

export const brandingFields = ['tagline_hi','tagline_en','founder_hi','founder_en','cofounder_hi','cofounder_en'] as const;
export type BrandingField = (typeof brandingFields)[number];

export async function readBranding(): Promise<Partial<Record<BrandingField, string | null>>> {
  if (!getSupabaseConfig()) return {};
  const client = createSupabasePublicClient();
  const { data } = await client.from('site_branding').select(brandingFields.join(',')).eq('id', true).maybeSingle();
  return (data ?? {}) as Partial<Record<BrandingField, string | null>>;
}

import { cache } from 'react';
import { createSupabasePublicClient, getSupabaseConfig } from '@/lib/supabase/server';
import { contactDefaults, validateContacts } from './model';

export const readContacts = cache(async () => {
  if (!getSupabaseConfig()) return contactDefaults;
  const { data } = await createSupabasePublicClient().from('site_contacts').select('settings').eq('id', true).maybeSingle();
  return (data && validateContacts(data.settings)) || contactDefaults;
});

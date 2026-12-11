'use server';

import { cookies } from 'next/headers';
import { localeCookie } from '@/lib/i18n';

export async function changeLanguage(formData: FormData) {
  const locale = formData.get('locale');
  if (locale !== 'en' && locale !== 'hi') return;

  (await cookies()).set(localeCookie, locale, {
    path: '/',
    maxAge: 60 * 60 * 24 * 365,
    httpOnly: true,
    sameSite: 'lax',
  });
}


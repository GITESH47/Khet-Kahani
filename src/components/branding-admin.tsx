'use client';

import { useActionState } from 'react';
import { saveBranding } from '@/app/dashboard/admin/actions';
import { adminMessages } from '@/lib/administration/messages';
import type { BrandingField } from '@/lib/administration/branding';
import type { Locale } from '@/lib/i18n';

const fields = {
  tagline_hi: 'टैगलाइन (हिंदी)', tagline_en: 'Tagline (English)',
  founder_hi: 'संस्थापक परिचय (हिंदी)', founder_en: 'Founder bio (English)',
  cofounder_hi: 'सह-संस्थापक परिचय (हिंदी)', cofounder_en: 'Co-founder bio (English)',
};

export function BrandingAdmin({ locale, values }: { locale: Locale; values: Partial<Record<BrandingField, string | null>> }) {
  const [status, action, pending] = useActionState(saveBranding, '');
  const t = adminMessages[locale];
  return (
    <form action={action} className="card grid gap-3">
      <h2>{t.brand}</h2>
      <div className="grid gap-3 sm:grid-cols-2">{(Object.keys(fields) as BrandingField[]).map((field) => (
        <label key={field} lang={field.endsWith('_hi') ? 'hi' : 'en'}>{fields[field]}
          <textarea className="field" name={field} maxLength={field.startsWith('tagline') ? 180 : 600} defaultValue={values[field] ?? ''} />
        </label>
      ))}</div>
      <button className="button button-accent justify-self-start" disabled={pending}>{t.saveBrand}</button>
      {status && <p role="status">{t[status]}</p>}
    </form>
  );
}

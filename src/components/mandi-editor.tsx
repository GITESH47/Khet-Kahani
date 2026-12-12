'use client';

import { useActionState } from 'react';
import { updateMandi } from '@/app/dashboard/mandi/actions';
import { DistrictField } from './district-field';
import type { Locale } from '@/lib/i18n';
import { mandiMessages } from '@/lib/mandi/messages';
import { mandiName, type Mandi } from '@/lib/mandi/model';

export function MandiEditor({ mandi, locale }: { mandi: Mandi; locale: Locale }) {
  const t = mandiMessages[locale];
  const [state, action, pending] = useActionState(updateMandi, '');
  return <details className="rounded-lg border border-forest/15 p-3">
    <summary className="cursor-pointer font-semibold">{mandiName(mandi, locale)} · {mandi.district}</summary>
    <form action={action} className="mt-3 grid gap-3">
      <input type="hidden" name="id" value={mandi.id} />
      <label>{t.name}<input className="field" name="name" required minLength={2} maxLength={140} defaultValue={mandi.name} /></label>
      <label>{t.hindi}<input className="field" name="hindi_name" minLength={2} maxLength={140} defaultValue={mandi.hindi_name ?? ''} /></label>
      <label>{t.english}<input className="field" name="english_name" minLength={2} maxLength={140} defaultValue={mandi.english_name ?? ''} /></label>
      <DistrictField locale={locale} label={t.district} value={mandi.district} required />
      <label>{t.address}<textarea className="field" name="address" maxLength={400} defaultValue={mandi.address ?? ''} /></label>
      <label className="flex items-center gap-2">
        <input type="checkbox" name="active" defaultChecked={mandi.active} />
        {locale === 'hi' ? 'मंडी सार्वजनिक दिखाएँ' : 'Show mandi publicly'}
      </label>
      <button className="button button-accent justify-self-start" disabled={pending}>{t.save}</button>
      {state && <p role="status">{t[state]}</p>}
    </form>
  </details>;
}

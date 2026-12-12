'use client';

import { DistrictField } from './district-field';
import { useActionState } from 'react';
import { saveFarmer, saveSeed } from '@/app/dashboard/seeds/actions';
import { seedMessages } from '@/lib/seeds/messages';
import { seedStatuses, type Farmer, type Seed } from '@/lib/seeds/model';
import type { Locale } from '@/lib/i18n';

type Labels = (typeof seedMessages)[Locale];
type Location = Pick<Farmer, 'district' | 'tehsil' | 'village'>;

function LocationFields({ labels, location, locale }: { labels: Labels; location?: Location | null; locale: Locale }) {
  return <div className="grid gap-3 md:grid-cols-3">{<DistrictField locale={locale} label={labels.district} value={location?.district} required />}{(['tehsil','village'] as const).map((key) =>
    <label className="grid gap-1" key={key}>{labels[key]}<input className="field" name={key} minLength={2} maxLength={100} required defaultValue={location?.[key]} /></label>)}</div>;
}

function PhotoField({ labels, required }: { labels: Labels; required?: boolean }) {
  return <label className="grid gap-1">{labels.photo}<input className="field" name="photo" type="file" accept="image/jpeg,image/png,image/webp" required={required} /><span className="field-hint">{labels.uploadHint}{!required && ` · ${labels.photoOptional}`}</span></label>;
}

export function FarmerForm({ locale, profile }: { locale: Locale; profile: Farmer | null }) {
  const t = seedMessages[locale];
  const [status, action, pending] = useActionState(saveFarmer, '');
  return (
    <form action={action} className="card grid gap-3">
      <h2>{t.farmer}</h2>
      <label className="grid gap-1">{t.name}<input className="field" name="full_name" minLength={2} maxLength={120} required defaultValue={profile?.full_name} /></label>
      <LocationFields locale={locale} labels={t} location={profile} />
      <label className="grid gap-1">{t.profilePhoto}<input className="field" name="photo" type="file" accept="image/jpeg,image/png,image/webp" /><span className="field-hint">{t.uploadHint} · {t.photoOptional}</span></label>
      <label className="grid gap-1"><span className="flex items-center gap-2"><input type="checkbox" name="consent" defaultChecked={profile?.contact_consent} />{t.consent}</span><span className="field-hint">{t.contactHint}</span></label>
      <button className="button button-accent" disabled={pending}>{pending ? t.working : t.profileSave}</button>
      {status && <p role="status">{t[status]}</p>}
    </form>
  );
}

export function SeedForm({ locale, profile, seed }: { locale: Locale; profile: Farmer; seed?: Seed }) {
  const t = seedMessages[locale];
  const [status, action, pending] = useActionState(saveSeed, '');
  return (
    <form action={action} className="grid gap-3">
      {seed && <input type="hidden" name="id" value={seed.id} />}
      <p className="field-hint">{locale === 'hi' ? `आपकी सूची ${profile.district} जिले में दिखाई जाएगी।` : `Your listing will appear in ${profile.district} district.`}</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="grid gap-1">{t.crop}<input className="field" name="crop" required minLength={2} maxLength={100} defaultValue={seed?.crop} placeholder={locale === 'hi' ? 'जैसे सोयाबीन' : 'e.g. Soybean'} /></label>
        <label className="grid gap-1">{t.variety}<input className="field" name="variety" required minLength={1} maxLength={120} defaultValue={seed?.variety} placeholder={locale === 'hi' ? 'जैसे JS 9560' : 'e.g. JS 9560'} /></label>
        <label className="grid gap-1">{t.pricePerKg}<input className="field" type="number" name="price" min="0" step="0.01" required defaultValue={seed?.price} /></label>
        <label className="grid gap-1">{t.quantityKg}<input className="field" type="number" name="quantity" min="0" step="0.01" required defaultValue={seed?.quantity} /></label>
      </div>
      <input type="hidden" name="price_unit" value="kg" />
      <input type="hidden" name="quantity_unit" value="kg" />
      {seed ? <label className="grid gap-1">{t.status}<select className="field" name="status" defaultValue={seed.status}>
        {seedStatuses.map((item) => <option key={item} value={item}>{t[item]}</option>)}
      </select></label> : <input type="hidden" name="status" value="available" />}
      <PhotoField labels={t} required={!seed} />
      <div className="flex flex-wrap gap-3">
        <button className="button button-accent" disabled={pending}>{pending ? t.working : t.save}</button>
        {seed && <button className="button button-outline" formNoValidate name="operation" value="delete" disabled={pending}>{t.delete}</button>}
      </div>
      {status && <p role="status">{t[status]}</p>}
    </form>
  );
}

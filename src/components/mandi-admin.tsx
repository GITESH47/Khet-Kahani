'use client';

import { DistrictField } from './district-field';
import { useActionState, useEffect, useState, type ReactNode } from 'react';
import Image from 'next/image';
import { createMandi, deleteRate, publishMandiPhoto, runMandiCleanup } from '@/app/dashboard/mandi/actions';
import { mandiMessages } from '@/lib/mandi/messages';
import { mandiName, type Mandi, type MandiRate } from '@/lib/mandi/model';
import type { Locale } from '@/lib/i18n';

function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="grid gap-1">{label}{children}</label>;
}

export function MandiAdmin({ locale, mandis, rates, date }: { locale: Locale; mandis: Mandi[]; rates: MandiRate[]; date: string }) {
  const t = mandiMessages[locale];
  const [newStatus, create, creating] = useActionState(createMandi, '');
  const [photoStatus, publish, publishing] = useActionState(publishMandiPhoto, '');
  const [deleteStatus, remove, removing] = useActionState(deleteRate, '');
  const [cleanupStatus, cleanup, cleaning] = useActionState(runMandiCleanup, '');
  const [photo, setPhoto] = useState<{ file: File; url: string } | null>(null);
  useEffect(() => () => { if (photo) URL.revokeObjectURL(photo.url); }, [photo]);
  const preview = photoStatus === 'saved' ? null : photo?.url;
  const districts = [...new Set(mandis.map((mandi) => mandi.district))].sort();

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <form action={create} className="card grid gap-3">
        <div className="listing-heading"><span className="listing-step">01</span><div><h2>{t.addMandi}</h2><p className="muted">{locale === 'hi' ? 'अपनी सूची में मंडी एक बार जोड़ें, फिर हर तारीख का भाव प्रकाशित करें।' : 'Add each market once, then publish its rates by date.'}</p></div></div>
        <Field label={t.name}><input className="field" name="name" required minLength={2} maxLength={140} /></Field>
        <Field label={t.hindi}><input className="field" name="hindi_name" minLength={2} maxLength={140} /></Field>
        <Field label={t.english}><input className="field" name="english_name" minLength={2} maxLength={140} /></Field>
        <DistrictField locale={locale} label={t.district} required />
        <Field label={t.address}><textarea className="field" name="address" maxLength={400} /></Field>
        <button className="button button-accent" disabled={creating}>{t.save}</button>
        {newStatus && <p role="status">{t[newStatus]}</p>}
      </form>
      <form action={publish} className="card grid content-start gap-3">
        <div className="listing-heading"><span className="listing-step">02</span><div><h2>{t.publishTitle}</h2><p className="muted">{t.publishHelp}</p></div></div>
        <Field label={t.choose}><select className="field" name="mandi" defaultValue="" required>
          <option value="" disabled>{t.choose}</option>
          {districts.map((district) => <optgroup key={district} label={district}>
            {mandis.filter((mandi) => mandi.district === district).map((mandi) => <option key={mandi.id} value={mandi.id}>{mandiName(mandi, locale)}</option>)}
          </optgroup>)}
        </select></Field>
        {!mandis.length && <p className="field-hint">{t.noMandis}</p>}
        <Field label={t.date}><input className="field" type="date" name="date" defaultValue={date} max={date} required /></Field>
        <Field label={t.photo}><input className="field" name="photo" type="file" accept="image/jpeg,image/png,image/webp" required onChange={(event) => {
          const file = event.currentTarget.files?.[0];
          setPhoto(file ? { file, url: URL.createObjectURL(file) } : null);
        }} /></Field>
        <p className="field-hint">{t.uploadHint}</p>
        {preview && <Image src={preview} alt={t.photo} width={500} height={300} unoptimized className="w-full max-h-60 object-contain" />}
        <label className="flex items-center gap-2"><input type="checkbox" name="replace" />{t.replace}</label>
        <button className="button button-accent" disabled={publishing || !mandis.length}>{publishing ? t.pending : t.publish}</button>
        {photoStatus && <p role="status">{t[photoStatus]}</p>}
      </form>
      {rates.length > 0 && <form action={remove} className="card grid gap-3">
        <Field label={t.delete}><select name="rate" className="field" required>
          <option value="">{t.history}</option>
          {rates.map((rate) => {
            const mandi = mandis.find((item) => item.id === rate.mandi_id);
            return <option key={rate.id} value={rate.id}>{mandi ? mandiName(mandi, locale) : rate.mandi_id} · {rate.rate_date}</option>;
          })}
        </select></Field>
        <button className="button button-outline" disabled={removing}>{t.delete}</button>
        {deleteStatus && <p role="status">{t[deleteStatus]}</p>}
      </form>}
      <form action={cleanup} className="card">
        <button className="button button-outline" disabled={cleaning}>{t.cleanup}</button>
        {cleanupStatus && <p role="status">{t[cleanupStatus]}</p>}
      </form>
    </div>
  );
}

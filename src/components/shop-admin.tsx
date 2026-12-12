'use client';

import Image from 'next/image';
import { DistrictField } from './district-field';
import { useActionState } from 'react';
import { saveProduct, saveShop } from '@/app/dashboard/shop/actions';
import type { Locale } from '@/lib/i18n';
import { seedMessages } from '@/lib/seeds/messages';
import { shopMessages } from '@/lib/shops/messages';
import type { Product, Shop } from '@/lib/shops/model';

function TextField({ name, label, value, required, max = 140, placeholder }: {
  name: string; label: string; value?: string | number | null; required?: boolean; max?: number; placeholder?: string;
}) {
  return <label className="grid gap-1">{label}<input className="field" name={name} defaultValue={value ?? undefined} required={required} maxLength={max} placeholder={placeholder} /></label>;
}

export function ShopForm({ locale, shop, mobile }: { locale: Locale; shop?: Shop | null; mobile: string | null }) {
  const t = shopMessages[locale];
  const shared = seedMessages[locale];
  const [state, action, pending] = useActionState(saveShop, '');
  return (
    <form action={action} className="card grid gap-4">
      <div><h2>{shop ? t.editShop : t.setupShop}</h2><p className="field-hint">{t.shopSetupHelp}</p></div>
      <label className="grid gap-1">{t.shopName}<input className="field" name="name" defaultValue={shop?.name} minLength={2} maxLength={140} required /></label>
      {shop && <Image src={'/media/shop/' + shop.id} alt={shop.name} width={480} height={320} unoptimized className="aspect-[3/2] max-h-64 w-full rounded-lg object-cover" />}
      <label className="grid gap-1">{t.shopPhoto}<input className="field" name="photo" type="file" accept="image/jpeg,image/png,image/webp" required={!shop} /><span className="field-hint">{shared.uploadHint}{shop && ' · ' + shared.photoOptional}</span></label>
      <div className="grid gap-3 sm:grid-cols-2">
        <DistrictField locale={locale} label={shared.district} value={shop?.district} required />
        <label className="grid gap-1 sm:col-span-2">{t.address}<textarea className="field" name="address" defaultValue={shop?.address} minLength={2} maxLength={400} required /></label>
      </div>
      <label className="grid gap-1">{t.website}<input className="field" name="website_url" type="url" inputMode="url" placeholder={t.websiteHint} defaultValue={shop?.website_url ?? ''} maxLength={2048} /><span className="field-hint">{locale === 'hi' ? 'वेबसाइट न हो तो खाली छोड़ दें।' : 'Leave this blank if you do not have a website.'}</span></label>
      <div className="rounded-xl border border-forest/15 bg-forest/5 p-3">
        <p className="font-semibold">{t.mobile}</p>
        {mobile ? <bdi>{mobile}</bdi> : <p className="field-hint">{locale === 'hi' ? 'खाते का नंबर उपलब्ध नहीं है। प्रोफ़ाइल सेटिंग में नंबर जोड़ें।' : 'No account number is available. Add one in account settings.'}</p>}
        <label className="mt-2 flex items-start gap-2"><input className="mt-1" type="checkbox" name="consent" defaultChecked={shop?.contact_consent} /><span>{t.showNumber}<span className="mt-1 block field-hint">{locale === 'hi' ? 'बिना सहमति के नंबर वेबसाइट पर नहीं दिखेगा।' : 'Your number stays private unless you give consent.'}</span></span></label>
      </div>
      <details className="rounded-xl border border-forest/15 p-3">
        <summary className="cursor-pointer font-semibold">{t.optionalLocation}</summary>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <TextField name="tehsil" label={shared.tehsil} value={shop?.tehsil} max={100} />
          <TextField name="village" label={shared.village} value={shop?.village} max={100} />
          <p className="field-hint sm:col-span-2">{t.coordinatesHelp}</p>
          <label className="grid gap-1">{t.latitude}<input className="field" name="latitude" type="number" min="-90" max="90" step="0.000001" defaultValue={shop?.latitude ?? ''} /></label>
          <label className="grid gap-1">{t.longitude}<input className="field" name="longitude" type="number" min="-180" max="180" step="0.000001" defaultValue={shop?.longitude ?? ''} /></label>
        </div>
      </details>
      <button className="button button-accent" disabled={pending}>{pending ? shared.working : t.save}</button>
      {state && <p role="status">{shared[state]}</p>}
    </form>
  );
}

export function ProductForm({ locale, product }: { locale: Locale; product?: Product }) {
  const t = shopMessages[locale];
  const shared = seedMessages[locale];
  const [state, action, pending] = useActionState(saveProduct, '');
  return (
    <form action={action} className="grid gap-3">
      {product && <><input name="id" type="hidden" value={product.id} /><Image src={'/media/product/' + product.id} alt={product.name} width={640} height={420} unoptimized className="aspect-[4/3] max-h-64 w-full rounded-lg object-cover" /></>}
      <div className="grid gap-3 sm:grid-cols-2">
        <TextField name="name" label={t.product} value={product?.name} required />
        <TextField name="company" label={t.company} value={product?.company} required />
        <label className="grid gap-1">{t.category}<select className="field" name="category" defaultValue={product?.category ?? ''} required>
          <option value="">{t.selectCategory}</option>
          {product?.category && !t.categories.some((option) => option.value === product.category) && <option value={product.category}>{product.category}</option>}
          {t.categories.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
        </select></label>
        <label>{shared.price}<input className="field" name="price" type="number" min="0" step="0.01" required defaultValue={product?.price} /></label>
      </div>
      <details className="rounded-xl border border-forest/15 p-3">
        <summary className="cursor-pointer font-semibold">{t.productExtra}</summary>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <TextField name="pack_size" label={t.pack} value={product?.pack_size} max={100} />
          <TextField name="price_unit" label={t.unit} value={product?.price_unit} max={100} />
          <label className="grid gap-1 sm:col-span-2">{shared.description}<textarea className="field" name="description" defaultValue={product?.description} maxLength={1500} /></label>
        </div>
      </details>
      <label className="grid gap-1">{t.productPhoto}<input className="field" name="photo" type="file" accept="image/jpeg,image/png,image/webp" required={!product} /><span className="field-hint">{shared.uploadHint}</span></label>
      <label className="flex items-center gap-2"><input type="checkbox" name="stock" defaultChecked={product?.in_stock ?? true} />{t.stock}</label>
      <div className="flex flex-wrap gap-3">
        <button className="button button-accent" disabled={pending}>{pending ? shared.working : t.saveProduct}</button>
        {product && <button className="button button-outline" formNoValidate name="operation" value="delete" disabled={pending}>{shared.delete}</button>}
      </div>
      {state && <p role="status">{shared[state]}</p>}
    </form>
  );
}

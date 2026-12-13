'use client';

import { useActionState } from 'react';
import { managePhoto } from '@/app/dashboard/gallery-actions';
import { seedMessages } from '@/lib/seeds/messages';
import type { GalleryPhoto } from '@/lib/uploads/gallery';
import type { Locale } from '@/lib/i18n';

export function GalleryEditor({ kind, id, locale, photos }: { kind: 'seed' | 'product'; id: string; locale: Locale; photos: GalleryPhoto[] }) {
  const t = seedMessages[locale];
  const heading = locale === 'hi' ? 'अतिरिक्त तस्वीरें' : 'Additional photographs';
  const [status, action, pending] = useActionState(managePhoto.bind(null, kind, id), '');

  return <section className="mt-5 border-t border-forest/15 pt-4">
    <h3>{heading}</h3>
    <form className="mt-3 grid gap-3" action={action}>
      <label>{t.photo}<input className="field" required name="photo" type="file" accept="image/jpeg,image/png,image/webp" /></label>
      <button className="button button-outline justify-self-start" disabled={pending}>{locale === 'hi' ? 'तस्वीर जोड़ें' : 'Add photograph'}</button>
    </form>
    {status && <p role="status">{t[status]}</p>}
    <ul className="mt-3 flex flex-wrap gap-3">{photos.map((photo) => <li key={photo.id}>
      <form className="flex items-center gap-2" action={action}>
        <input type="hidden" name="id" value={photo.id} />
        <a className="underline" href={`/dashboard/gallery/${photo.id}`} target="_blank" rel="noreferrer">{t.photo}</a>
        <button className="button button-outline" name="operation" value="delete" disabled={pending}>{t.delete}</button>
      </form>
    </li>)}</ul>
  </section>;
}

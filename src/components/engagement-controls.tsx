'use client';

import { useActionState } from 'react';
import { saveReview, setFavourite, submitReport } from '@/app/dashboard/engagement-actions';
import { engagementMessages } from '@/lib/engagement/messages';
import { reasons, type ReviewTarget, type TargetKind } from '@/lib/engagement/model';
import type { Locale } from '@/lib/i18n';

type Props = { target: string; locale: Locale };

export function FavouriteButton({ kind, target, locale, saved }: Props & { kind: 'farmer' | 'seed' | 'shop'; saved: boolean }) {
  const t = engagementMessages[locale];
  const [status, action, pending] = useActionState(setFavourite.bind(null, kind, target), '');
  return <form action={action}>
    {saved && <input type="hidden" name="remove" value="1" />}
    <button className="button button-outline" disabled={pending}>{saved ? t.unfavourite : t.favourite}</button>
    {status && <span className="ml-2" role="status">{t[status]}</span>}
  </form>;
}

export function ReportForm({ kind, target, locale }: Props & { kind: TargetKind }) {
  const t = engagementMessages[locale];
  const [status, action, pending] = useActionState(submitReport.bind(null, kind, target), '');
  return (
    <details className="my-3">
      <summary className="cursor-pointer underline">{t.report}</summary>
      <form action={action} className="mt-2 grid max-w-md gap-2">
        <label>{t.reason}<select className="field" name="reason">
          {reasons.map((item) => <option key={item} value={item}>{t[item]}</option>)}
        </select></label>
        <label>{t.details}<textarea className="field" name="details" maxLength={1000} /></label>
        <button className="button button-outline" disabled={pending}>{t.submitReport}</button>
        {status && <p role="status">{t[status]}</p>}
      </form>
    </details>
  );
}

export function ReviewForm({ kind, target, locale, prior }: Props & { kind: ReviewTarget; prior?: { rating: number; body: string | null } }) {
  const t = engagementMessages[locale];
  const [status, action, pending] = useActionState(saveReview.bind(null, kind, target), '');
  return (
    <form action={action} className="my-4 grid max-w-lg gap-3">
      <label>{t.rating}<select className="field" name="rating" defaultValue={prior?.rating ?? 5}>
        {[5,4,3,2,1].map((rating) => <option key={rating}>{rating}</option>)}
      </select></label>
      <label>{t.note}<textarea className="field" name="body" maxLength={1000} defaultValue={prior?.body ?? ''} /></label>
      <div className="flex flex-wrap gap-2">
        <button className="button button-accent" disabled={pending}>{t.post}</button>
        {prior && <button className="button button-outline" name="remove" value="1" disabled={pending}>{t.remove}</button>}
      </div>
      {status && <p role="status">{t[status]}</p>}
    </form>
  );
}

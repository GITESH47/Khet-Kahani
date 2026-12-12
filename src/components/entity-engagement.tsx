import Link from 'next/link';
import { readAccount } from '@/lib/auth/session';
import { engagementMessages } from '@/lib/engagement/messages';
import type { ReviewTarget } from '@/lib/engagement/model';
import type { Locale } from '@/lib/i18n';
import { createSupabasePublicClient } from '@/lib/supabase/server';
import { FavouriteButton, ReportForm, ReviewForm } from './engagement-controls';

type Review = { id: string; reviewer_id: string; rating: number; body: string | null; created_at: string };

export async function EntityEngagement({ kind, target, locale }: { kind: ReviewTarget; target: string; locale: Locale }) {
  const t = engagementMessages[locale];
  const account = await readAccount();
  const client = createSupabasePublicClient();
  const field = `${kind}_id`;
  const [{ data: publicRows }, { data: prior }, { data: favourite }] = await Promise.all([
    client.from('reviews').select('id,reviewer_id,rating,body,created_at').eq(field, target)
      .eq('visible', true).order('created_at', { ascending: false }),
    account?.role ? account.client.from('reviews').select('rating,body').eq(field, target).eq('reviewer_id', account.user.id).maybeSingle() : { data: null },
    account?.role ? account.client.from('favourites').select('id').eq(field, target).eq('user_id', account.user.id).maybeSingle() : { data: null },
  ]);
  const reviews = (publicRows ?? []) as Review[];
  const average = reviews.length ? (reviews.reduce((sum, row) => sum + row.rating, 0) / reviews.length).toFixed(1) : null;
  const { data: reviewerRows } = reviews.length
    ? await client.from('farmer_profiles').select('id,full_name').in('id', [...new Set(reviews.map((review) => review.reviewer_id))])
    : { data: [] };
  const names = new Map((reviewerRows ?? []).map((row) => [row.id, row.full_name]));

  return (
    <section className="card my-6">
      <h2>{t.reviews}</h2>
      <p className="my-2">{average ? `${average}/5 · ${reviews.length} ${t.count}` : t.noReviews}</p>
      {account?.role ? <>
        <FavouriteButton kind={kind} target={target} saved={Boolean(favourite)} locale={locale} />
        <ReportForm kind={kind} target={target} locale={locale} />
        {account.user.id !== target && <ReviewForm kind={kind} target={target} locale={locale} prior={prior ?? undefined} />}
      </> : <Link className="button button-outline" href="/login">{t.login}</Link>}
      <ul className="grid gap-3">
        {reviews.map((review) => <li className="rounded-lg border border-forest/10 p-3" key={review.id}>
          <strong>{names.get(review.reviewer_id) ?? t.member} · {review.rating}/5</strong>
          <p><time dateTime={review.created_at}>{new Date(review.created_at).toLocaleDateString(locale === 'hi' ? 'hi-IN' : 'en-IN', { timeZone: 'Asia/Kolkata' })}</time></p>
          {review.body && <p className="break-words">{review.body}</p>}
          {account?.role && <ReportForm kind="review" target={review.id} locale={locale} />}
        </li>)}
      </ul>
    </section>
  );
}

export async function ListingEngagement({ kind, target, locale }: { kind: 'seed' | 'product'; target: string; locale: Locale }) {
  const account = await readAccount();
  if (!account?.role) return null;
  const { data: saved } = kind === 'seed'
    ? await account.client.from('favourites').select('id').eq('user_id', account.user.id).eq('seed_id', target).maybeSingle()
    : { data: null };
  return <div className="mt-3">
    {kind === 'seed' && <FavouriteButton kind="seed" target={target} saved={Boolean(saved)} locale={locale} />}
    <ReportForm kind={kind} target={target} locale={locale} />
  </div>;
}

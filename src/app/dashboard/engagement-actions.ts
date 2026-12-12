'use server';

import { revalidatePath } from 'next/cache';
import { requireAccount } from '@/lib/auth/session';
import { asUuid } from '@/lib/mandi/model';
import { reasons, targetTables, type TargetKind, type ReviewTarget } from '@/lib/engagement/model';
import { boundedText } from '@/lib/seeds/model';

type State = '' | 'sent' | 'error' | 'duplicate';

function ownsTarget(kind: TargetKind) {
  return typeof kind === 'string' && Object.hasOwn(targetTables, kind);
}

function refresh() {
  revalidatePath('/seeds/[id]', 'page');
  revalidatePath('/shops/[id]', 'page');
  revalidatePath('/dashboard/favourites');
}

export async function setFavourite(kind: TargetKind, target: string, _state: State, form: FormData): Promise<State> {
  const { client, user } = await requireAccount();
  if (!asUuid(target) || (kind !== 'farmer' && kind !== 'seed' && kind !== 'shop')) return 'error';

  const field = `${kind}_id`;
  if (form.get('remove') === '1') {
    const { error } = await client.from('favourites').delete().eq('user_id', user.id).eq(field, target);
    if (error) return 'error';
  } else {
    const { data } = await client.from(targetTables[kind]).select('id').eq('id', target).maybeSingle();
    if (!data) return 'error';
    const { error } = await client.from('favourites').insert({ user_id: user.id, [field]: target });
    if (error && error.code !== '23505') return 'error';
  }
  refresh();
  return 'sent';
}

export async function saveReview(kind: ReviewTarget, target: string, _state: State, form: FormData): Promise<State> {
  const { client, user } = await requireAccount();
  if (!asUuid(target) || user.id === target || (kind !== 'farmer' && kind !== 'shop')) return 'error';

  const field = `${kind}_id`;
  const table = client.from('reviews');
  if (form.get('remove') === '1') {
    const { error } = await table.delete().eq('reviewer_id', user.id).eq(field, target);
    if (error) return 'error';
  } else {
    const rating = form.get('rating');
    if (typeof rating !== 'string' || !/^[1-5]$/.test(rating)) return 'error';
    const { data: parent } = await client.from(targetTables[kind]).select('id').eq('id', target).maybeSingle();
    if (!parent) return 'error';
    const values = { rating: Number(rating), body: boundedText(form, 'body', 1, 1000) };
    const { data: current } = await table.select('id').eq('reviewer_id', user.id).eq(field, target).maybeSingle();
    const mutation = current ? table.update(values).eq('id', current.id).eq('reviewer_id', user.id)
      : table.insert({ ...values, reviewer_id: user.id, [field]: target });
    if ((await mutation).error) return 'error';
  }
  refresh();
  return 'sent';
}

export async function submitReport(kind: TargetKind, target: string, _state: State, form: FormData): Promise<State> {
  const { client, user } = await requireAccount();
  if (!asUuid(target) || !ownsTarget(kind)) return 'error';
  const reason = reasons.find((value) => value === form.get('reason'));
  if (!reason) return 'error';
  const { data } = await client.from(targetTables[kind]).select('id').eq('id', target).maybeSingle();
  if (!data) return 'error';
  const { error } = await client.from('reports').insert({
    reporter_id: user.id, [`${kind}_id`]: target, reason, details: boundedText(form, 'details', 1, 1000),
  });
  if (error) return error.code === '23505' ? 'duplicate' : 'error';
  refresh();
  return 'sent';
}

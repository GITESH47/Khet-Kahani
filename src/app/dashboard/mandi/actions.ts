'use server';

import { districtName } from '@/lib/locations';
import { revalidatePath } from 'next/cache';
import { requireAccount } from '@/lib/auth/session';
import { earliestRateDate } from '@/lib/mandi/data';
import { asUuid, kolkataDate, parseDate } from '@/lib/mandi/model';
import { cleanupMandiPhotos } from '@/lib/mandi/cleanup';
import { validateImage } from '@/lib/uploads/image';

type State = '' | 'saved' | 'invalid' | 'failed' | 'duplicate';

function text(form: FormData, name: string, min: number, max: number) {
  const value = form.get(name);
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.length >= min && trimmed.length <= max ? trimmed : null;
}

function refresh() {
  revalidatePath('/mandi');
  revalidatePath('/mandi/[id]', 'page');
  revalidatePath('/dashboard/mandi');
  revalidatePath('/');
}

export async function createMandi(_previous: State, form: FormData): Promise<State> {
  const { client } = await requireAccount('admin');
  const name = text(form, 'name', 2, 140);
  const district = districtName(form.get('district'));
  if (!name || !district) return 'invalid';
  const { error } = await client.from('mandis').insert({
    name, district,
    hindi_name: text(form, 'hindi_name', 2, 140),
    english_name: text(form, 'english_name', 2, 140),
    address: text(form, 'address', 1, 400),
  });
  if (error) return 'failed';
  refresh();
  return 'saved';
}

export async function publishMandiPhoto(_previous: State, form: FormData): Promise<State> {
  const { client } = await requireAccount('admin');
  const mandiId = asUuid(form.get('mandi'));
  const rateDate = parseDate(form.get('date'));
  const image = await validateImage(form.get('photo'));
  if (!mandiId || !rateDate || rateDate < earliestRateDate() || rateDate > kolkataDate() || !image) return 'invalid';

  const { data: existing, error: readError } = await client.from('mandi_rates')
    .select('id,photo_path').eq('mandi_id', mandiId).eq('rate_date', rateDate).maybeSingle();
  if (readError) return 'failed';
  if (existing && form.get('replace') !== 'on') return 'duplicate';

  const path = `${crypto.randomUUID()}.${image.extension}`;
  const storage = client.storage.from('mandi-photos');
  const { error: uploadError } = await storage.upload(path, image.file, { contentType: image.file.type });
  if (uploadError) return 'failed';

  const table = client.from('mandi_rates');
  const update = existing
    ? table.update({ photo_path: path, updated_at: new Date().toISOString() }).eq('id', existing.id).eq('photo_path', existing.photo_path)
    : table.insert({ mandi_id: mandiId, rate_date: rateDate, photo_path: path });
  const { data, error } = await update.select('id').maybeSingle();
  if (error || !data) {
    await storage.remove([path]);
    return error?.code === '23505' ? 'duplicate' : 'failed';
  }
  refresh();
  return 'saved';
}

export async function deleteRate(_previous: State, form: FormData): Promise<State> {
  const { client } = await requireAccount('admin');
  const id = asUuid(form.get('rate'));
  if (!id) return 'invalid';
  const { error } = await client.from('mandi_rates').delete().eq('id', id);
  if (error) return 'failed';
  refresh();
  return 'saved';
}

export async function runMandiCleanup(): Promise<State> {
  await requireAccount('admin');
  const result = await cleanupMandiPhotos();
  if (!result) return 'failed';
  console.info('Mandi retention cleanup', result);
  refresh();
  return 'saved';
}


export async function updateMandi(_previous: State, form: FormData): Promise<State> {
  const { client } = await requireAccount('admin');
  const id = asUuid(form.get('id'));
  const name = text(form, 'name', 2, 140);
  const district = districtName(form.get('district'));
  if (!id || !name || !district) return 'invalid';
  const { data, error } = await client.from('mandis').update({
    name, district, active: form.get('active') === 'on',
    hindi_name: text(form, 'hindi_name', 2, 140),
    english_name: text(form, 'english_name', 2, 140),
    address: text(form, 'address', 1, 400),
  }).eq('id', id).select('id').maybeSingle();
  if (error || !data) return 'failed';
  refresh();
  return 'saved';
}

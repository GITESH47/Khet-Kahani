'use server';

import { districtName } from '@/lib/locations';
import { revalidatePath } from 'next/cache';
import { requireAccount } from '@/lib/auth/session';
import { asUuid } from '@/lib/mandi/model';
import { boundedText, decimal } from '@/lib/seeds/model';
import { validateImage } from '@/lib/uploads/image';
import { parseNearLocation } from '@/lib/location-distance';

type State = '' | 'saved' | 'invalid' | 'failed';

function refresh() {
  revalidatePath('/dashboard/shop');
  revalidatePath('/shops');
  revalidatePath('/shops/[id]', 'page');
}

function websiteUrl(form: FormData) {
  const value = form.get('website_url');
  if (typeof value !== 'string' || !value.trim()) return null;
  const candidate = value.trim();
  if (candidate.length > 2048) return null;
  try {
    const parsed = new URL(candidate);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? parsed.href : null;
  } catch {
    return null;
  }
}

export async function saveShop(_old: State, form: FormData): Promise<State> {
  const { client, user } = await requireAccount('shopkeeper');
  const name = boundedText(form, 'name', 2, 140);
  const address = boundedText(form, 'address', 2, 400);
  const district = districtName(form.get('district'));
  const websiteValue = form.get('website_url');
  const website = typeof websiteValue === 'string' && websiteValue.trim() ? websiteUrl(form) : null;
  if (!name || !address || !district || (websiteValue && !website)) return 'invalid';
  const latitude = form.get('latitude');
  const longitude = form.get('longitude');
  if (typeof latitude !== 'string' || typeof longitude !== 'string') return 'invalid';
  const hasLatitude = Boolean(latitude.trim());
  const hasLongitude = Boolean(longitude.trim());
  const location = hasLatitude && hasLongitude ? parseNearLocation(latitude.trim(), longitude.trim()) : null;
  if (hasLatitude !== hasLongitude || (hasLatitude && !location)) return 'invalid';

  const { data: previous, error: readError } = await client.from('shops')
    .select('photo_path,display_owner,pin,latitude,longitude,hours')
    .eq('id', user.id).maybeSingle();
  if (readError) return 'failed';
  const profileName = typeof user.user_metadata.full_name === 'string' ? user.user_metadata.full_name.trim() : '';
  const ownerName = profileName.length >= 2 ? profileName.slice(0, 120) : name;
  const description = boundedText(form, 'description', 1, 1500) ?? `${name} · ${address}`.slice(0, 1500);
  const tehsil = boundedText(form, 'tehsil', 2, 100);
  const village = boundedText(form, 'village', 2, 100);
  const upload = form.get('photo');
  const image = upload instanceof File && upload.size ? await validateImage(upload) : null;
  if ((!previous || (upload instanceof File && upload.size)) && !image) return 'invalid';
  const storage = client.storage.from('shop-photos');
  const path = image ? `${user.id}/${crypto.randomUUID()}.${image.extension}` : null;
  if (image && path && (await storage.upload(path, image.file, { contentType: image.file.type })).error) return 'failed';

  const record = {
    id: user.id, owner_name: ownerName, display_owner: previous?.display_owner ?? false,
    name, address, description, district, tehsil, village, pin: previous?.pin ?? null,
    latitude: location?.lat ?? null, longitude: location?.lon ?? null,
    hours: previous?.hours ?? null, website_url: website, contact_consent: form.get('consent') === 'on',
    ...(path ? { photo_path: path } : {}),
  };
  const table = client.from('shops');
  const mutation = previous ? table.update(record).eq('id', user.id) : table.insert(record);
  const { data, error } = await mutation.select('id').maybeSingle();
  if (!data || error) {
    if (path) await storage.remove([path]);
    return 'failed';
  }
  if (path && previous?.photo_path) await storage.remove([previous.photo_path]);
  refresh();
  return 'saved';
}

export async function saveProduct(_old: State, form: FormData): Promise<State> {
  const { client, user } = await requireAccount('shopkeeper');
  const id = asUuid(form.get('id'));
  if (form.get('id') && !id) return 'invalid';
  const storage = client.storage.from('product-photos');

  if (id && form.get('operation') === 'delete') {
    const { data: extra } = await client.from('marketplace_photos').select('photo_path').eq('owner_id', user.id).eq('product_id', id);
    const { data, error } = await client.from('shop_products').delete().eq('id', id).eq('shop_id', user.id).select('photo_path').maybeSingle();
    if (!data || error) return 'failed';
    await storage.remove([data.photo_path, ...(extra ?? []).map(({ photo_path }) => photo_path)]);
    refresh();
    return 'saved';
  }

  const name = boundedText(form, 'name', 2, 140);
  const company = boundedText(form, 'company', 2, 140);
  const category = boundedText(form, 'category', 2, 100);
  const price = decimal(form, 'price', 9_999_999_999.99);
  if (!name || !company || !category || price === null) return 'invalid';

  const { data: previous, error: readError } = id
    ? await client.from('shop_products').select('photo_path,description').eq('id', id).eq('shop_id', user.id).maybeSingle()
    : { data: null, error: null };
  if (id && (!previous || readError)) return 'failed';
  const description = boundedText(form, 'description', 1, 1500) ?? previous?.description ?? `${name} · ${category}`;

  const upload = form.get('photo');
  const image = upload instanceof File && upload.size ? await validateImage(upload) : null;
  if ((!id || (upload instanceof File && upload.size)) && !image) return 'invalid';
  const path = image ? `${user.id}/${crypto.randomUUID()}.${image.extension}` : null;
  if (image && path && (await storage.upload(path, image.file, { contentType: image.file.type })).error) return 'failed';

  const record = {
    shop_id: user.id, name, company, category, description, price, in_stock: form.get('stock') === 'on',
    pack_size: boundedText(form, 'pack_size', 1, 100), price_unit: boundedText(form, 'price_unit', 1, 100),
    ...(path ? { photo_path: path } : {}),
  };
  const table = client.from('shop_products');
  const mutation = id ? table.update(record).eq('id', id).eq('shop_id', user.id) : table.insert(record);
  const { data, error } = await mutation.select('id').maybeSingle();
  if (error || !data) {
    if (path) await storage.remove([path]);
    return 'failed';
  }
  if (path && previous?.photo_path) await storage.remove([previous.photo_path]);
  refresh();
  return 'saved';
}

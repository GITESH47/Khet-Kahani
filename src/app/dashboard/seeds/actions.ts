'use server';

import { districtName } from '@/lib/locations';
import { revalidatePath } from 'next/cache';
import { requireAccount } from '@/lib/auth/session';
import { asUuid } from '@/lib/mandi/model';
import { boundedText, decimal, seedStatuses, seedUnits } from '@/lib/seeds/model';
import { validateImage } from '@/lib/uploads/image';

type State = '' | 'saved' | 'invalid' | 'failed';

function refresh() {
  revalidatePath('/dashboard/seeds');
  revalidatePath('/seeds');
  revalidatePath('/seeds/[id]', 'page');
}

function place(form: FormData) {
  const district = districtName(form.get('district'));
  const tehsil = boundedText(form, 'tehsil', 2, 100);
  const village = boundedText(form, 'village', 2, 100);
  return district && tehsil && village ? { district, tehsil, village } : null;
}

export async function saveFarmer(_old: State, form: FormData): Promise<State> {
  const { client, user } = await requireAccount('farmer');
  const fullName = boundedText(form, 'full_name', 2, 120);
  const location = place(form);
  if (!fullName || !location) return 'invalid';

  const { data: previous, error: readError } = await client.from('farmer_profiles').select('photo_path').eq('id', user.id).maybeSingle();
  if (readError) return 'failed';
  const upload = form.get('photo');
  const image = upload instanceof File && upload.size ? await validateImage(upload) : null;
  if (upload instanceof File && upload.size && !image) return 'invalid';

  const storage = client.storage.from('farmer-photos');
  const path = image ? `${user.id}/${crypto.randomUUID()}.${image.extension}` : null;
  if (image && path && (await storage.upload(path, image.file, { contentType: image.file.type })).error) return 'failed';

  const { error } = await client.from('farmer_profiles').upsert({
    id: user.id, full_name: fullName, ...location, contact_consent: form.get('consent') === 'on',
    ...(path ? { photo_path: path } : {}),
  });
  if (error) {
    if (path) await storage.remove([path]);
    return 'failed';
  }
  if (path && previous?.photo_path) await storage.remove([previous.photo_path]);
  refresh();
  return 'saved';
}

export async function saveSeed(_old: State, form: FormData): Promise<State> {
  const { client, user } = await requireAccount('farmer');
  const id = asUuid(form.get('id'));
  if (form.get('id') && !id) return 'invalid';

  if (id && form.get('operation') === 'delete') {
    const { data: extra } = await client.from('marketplace_photos').select('photo_path').eq('owner_id', user.id).eq('seed_id', id);
    const { data, error } = await client.from('seed_listings').delete().eq('id', id).eq('farmer_id', user.id).select('photo_path').maybeSingle();
    if (error || !data) return 'failed';
    await client.storage.from('seed-photos').remove([data.photo_path, ...(extra ?? []).map(({ photo_path }) => photo_path)]);
    refresh();
    return 'saved';
  }

  const [{ data: farmer, error: profileError }, { data: previous, error: readError }] = await Promise.all([
    client.from('farmer_profiles').select('district,tehsil,village').eq('id', user.id).maybeSingle(),
    id ? client.from('seed_listings').select('photo_path,description,packet_weight_kg').eq('id', id).eq('farmer_id', user.id).maybeSingle()
      : Promise.resolve({ data: null, error: null }),
  ]);
  if (profileError) return 'failed';
  if (id && (!previous || readError)) return 'failed';

  const crop = boundedText(form, 'crop', 2, 100);
  const variety = boundedText(form, 'variety', 1, 120);
  const seedName = boundedText(form, 'seed_name', 2, 140) ?? (crop && variety ? `${crop} ${variety}`.slice(0, 140) : null);
  const description = boundedText(form, 'description', 1, 1500) ?? previous?.description ?? (crop && variety ? `${crop} · ${variety}` : null);
  const location = farmer ? { district: farmer.district, tehsil: farmer.tehsil, village: farmer.village } : null;
  const price = decimal(form, 'price', 9_999_999_999.99);
  const quantity = decimal(form, 'quantity', 9_999_999_999.99);
  const priceUnit = seedUnits.find((unit) => unit === form.get('price_unit'));
  const quantityUnit = seedUnits.find((unit) => unit === form.get('quantity_unit'));
  const status = seedStatuses.find((option) => option === form.get('status'));
  const weight = form.get('packet_weight_kg');
  const packetWeight = weight ? decimal(form, 'packet_weight_kg', 9_999_999.999, 3)
    : previous?.packet_weight_kg == null ? null : Number(previous.packet_weight_kg);
  if (!seedName || !crop || !variety || !description || !location || price === null || quantity === null
    || !priceUnit || !quantityUnit || !status || (weight && (!packetWeight || priceUnit !== 'packet'))) return 'invalid';

  const upload = form.get('photo');
  const image = upload instanceof File && upload.size ? await validateImage(upload) : null;
  if ((!id || (upload instanceof File && upload.size)) && !image) return 'invalid';
  const storage = client.storage.from('seed-photos');
  const path = image ? `${user.id}/${crypto.randomUUID()}.${image.extension}` : null;
  if (image && path && (await storage.upload(path, image.file, { contentType: image.file.type })).error) return 'failed';

  const row = { farmer_id: user.id, seed_name: seedName, crop, variety, description, ...location,
    price, quantity, price_unit: priceUnit, quantity_unit: quantityUnit, packet_weight_kg: packetWeight, status,
    ...(path ? { photo_path: path } : {}),
  };
  const table = client.from('seed_listings');
  const mutation = id ? table.update(row).eq('id', id).eq('farmer_id', user.id) : table.insert(row);
  const { data, error } = await mutation.select('id').maybeSingle();
  if (error || !data) {
    if (path) await storage.remove([path]);
    return 'failed';
  }
  if (path && previous?.photo_path) await storage.remove([previous.photo_path]);
  refresh();
  return 'saved';
}

import { normalizedQuery } from '@/lib/mandi/model';
import { normalizeIndianMobile } from '@/lib/auth/model';

export const seedUnits = ['kg', 'quintal', 'packet'] as const;
export const seedStatuses = ['available', 'sold_out', 'archived'] as const;

export function boundedText(form: FormData, key: string, min: number, max: number) {
  const item = form.get(key);
  if (typeof item !== 'string') return null;
  const value = item.trim().normalize('NFC');
  return value.length >= min && value.length <= max ? value : null;
}

export function decimal(form: FormData, key: string, max: number, fraction = 2) {
  const item = form.get(key);
  if (typeof item !== 'string' || !new RegExp(`^\\d{1,10}(?:\\.\\d{1,${fraction}})?$`).test(item)) return null;
  const value = Number(item);
  return value <= max ? value : null;
}

export function publicContact(phone: string | null, body: string) {
  const number = normalizeIndianMobile(phone);
  return number ? { call: `tel:${number}`, whatsapp: `https://wa.me/${number.slice(1)}?text=${encodeURIComponent(body)}` } : null;
}

export type Farmer = {
  id: string; full_name: string; district: string; tehsil: string; village: string;
  contact_consent: boolean; contact_phone: string | null; photo_path: string | null;
};

export type Seed = {
  id: string; farmer_id: string; seed_name: string; crop: string; variety: string; price: number;
  price_unit: (typeof seedUnits)[number]; quantity: number; quantity_unit: (typeof seedUnits)[number];
  packet_weight_kg: number | null; description: string; district: string; tehsil: string;
  village: string; status: (typeof seedStatuses)[number]; photo_path: string;
};

export type FarmerResult = Pick<Farmer, 'full_name' | 'district' | 'tehsil' | 'village' | 'photo_path'> & {
  farmer_id: string; matching_count: number; price: number | null; price_unit: Seed['price_unit'] | null;
};

export type SeedSearchResult = Pick<Seed, 'crop' | 'variety' | 'price' | 'price_unit' | 'quantity' | 'quantity_unit' | 'district' | 'tehsil' | 'village'> & {
  seed_id: string; farmer_id: string; farmer_name: string; seed_photo_path: string;
  contact_phone: string | null; farmer_photo_path: string | null;
};

export function matchSeed(seed: Seed, query: string, aliases: Record<string, string>) {
  const q = normalizedQuery(query).toLowerCase();
  const crop = seed.crop.toLowerCase();
  return !q || [seed.seed_name, seed.variety, crop].some((value) => value.toLowerCase().includes(q))
    || Boolean(aliases[q] && aliases[q] === aliases[crop]);
}

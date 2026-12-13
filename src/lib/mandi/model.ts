export function kolkataDate(at: Date = new Date()) {
  const local = new Date(at.getTime() + 330 * 60 * 1000);
  return local.toISOString().slice(0, 10);
}

export function parseDate(value: unknown) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const time = Date.parse(value);
  return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === value ? value : null;
}

export function asUuid(value: unknown) {
  return typeof value === 'string' && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value) ? value : null;
}

export type Mandi = {
  id: string;
  name: string;
  hindi_name: string | null;
  english_name: string | null;
  district: string;
  address: string | null;
  active: boolean;
};

export type MandiRate = {
  id: string;
  mandi_id: string;
  rate_date: string;
  updated_at: string;
};

export function mandiName(mandi: Mandi, locale: 'hi' | 'en') {
  return (locale === 'hi' ? mandi.hindi_name : mandi.english_name) ?? mandi.name;
}

export function normalizedQuery(value: unknown) {
  return typeof value === 'string' ? value.normalize('NFKC').trim().slice(0, 100) : '';
}

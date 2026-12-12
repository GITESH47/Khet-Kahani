import defaults from './defaults.json';
export type Contacts = typeof defaults;
export const contactDefaults = defaults;
export const contactFields = Object.keys(defaults).filter((key) => key !== 'floating') as Exclude<keyof Contacts,'floating'>[];

export function validateContacts(input: Record<string, unknown>): Contacts | null {
  const result = { ...defaults };
  for (const key of contactFields) {
    const item = input[key];
    if (typeof item !== 'string') return null;
    const value = item.trim();
    if (!value || value.length > (key.startsWith('description') ? 450 : 180)) return null;
    if ((key.endsWith('_phone') || key.endsWith('_whatsapp')) && !/^\+91[6-9]\d{9}$/.test(value)) return null;
    if (key === 'community_url' && !/^https:\/\/chat\.whatsapp\.com\/[A-Za-z0-9]{16,80}$/.test(value)) return null;
    if (key === 'instagram_url' && !/^https:\/\/(?:www\.)?instagram\.com\/[\w.]{1,30}\/$/.test(value)) return null;
    if (key === 'instagram_username' && !/^[\w.]{1,30}$/.test(value)) return null;
    result[key] = value;
  }
  if (typeof input.floating !== 'boolean' || new URL(result.instagram_url).pathname !== `/${result.instagram_username}/`) return null;
  return { ...result, floating: input.floating };
}
export function displayPhone(phone: string) {
  return `+91 ${phone.slice(3)}`;
}
export function whatsappNumber(phone: string) {
  return `https://wa.me/${phone.slice(1)}`;
}

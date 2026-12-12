import { normalizeIndianMobile } from './model';

export const adminNames = ['gitesh_admin', 'ritesh_admin'] as const;

export function authAlias(value: string, admin = false) {
  const username = value.trim().toLowerCase();
  if (admin) return adminNames.some((name) => name === username) ? `admin-${username}@accounts.khet-kahani.invalid` : null;
  const phone = normalizeIndianMobile(value);
  return phone ? `mobile-${phone.slice(1)}@accounts.khet-kahani.invalid` : null;
}

export function validNewPassword(value: unknown): value is string {
  return typeof value === 'string' && value.length >= 8 && new TextEncoder().encode(value).length <= 72;
}

export function registrationName(value: unknown) {
  if (typeof value !== 'string') return null;
  const name = value.trim().normalize('NFC');
  return name.length >= 2 && name.length <= 120 && !/[\u0000-\u001f\u007f]/.test(name) ? name : null;
}

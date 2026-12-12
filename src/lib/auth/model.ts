export const signupRoles = ['farmer', 'shopkeeper'] as const;
export type SignupRole = (typeof signupRoles)[number];
export type AccountRole = SignupRole | 'admin';

export function isSignupRole(value: unknown): value is SignupRole {
  return value === 'farmer' || value === 'shopkeeper';
}

export function isAccountRole(value: unknown): value is AccountRole {
  return value === 'admin' || isSignupRole(value);
}

export function normalizeIndianMobile(value: unknown) {
  if (typeof value !== 'string' || value.length > 32) return null;
  const match = /^(?:\+91)?([6-9]\d{9})$/.exec(value.trim().replace(/[\s-]/g, ''));
  return match ? `+91${match[1]}` : null;
}

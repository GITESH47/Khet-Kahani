import { expect, it } from 'vitest';
import {
  isServiceSecret,
  isValidInitialAdminPassword,
  normalizeAdminId,
  parseProvisionArgs,
  validateProjectRef,
  validateProjectUrl,
} from '../scripts/provision-hosted-admin.mjs';

it('allows only the two explicitly authorized administrator IDs', () => {
  expect(normalizeAdminId(' GITESH_ADMIN ')).toBe('gitesh_admin');
  expect(normalizeAdminId('ritesh_admin')).toBe('ritesh_admin');
  expect(() => normalizeAdminId('farmer')).toThrow(/authorized administrator IDs/);
});

it('requires a valid project ref and an HTTPS URL for that exact Supabase project', () => {
  const projectRef = 'abcdefghijklmnopqrst';
  expect(validateProjectRef(projectRef)).toBe(projectRef);
  expect(() => validateProjectRef('wrong-project')).toThrow(/project reference/);
  expect(validateProjectUrl(`https://${projectRef}.supabase.co`, projectRef)).toBe(`https://${projectRef}.supabase.co`);
  expect(() => validateProjectUrl('https://other-project.supabase.co', projectRef)).toThrow(/match the explicitly selected project/);
  expect(() => validateProjectUrl(`http://${projectRef}.supabase.co`, projectRef)).toThrow(/match the explicitly selected project/);
});

it('requires strong, Supabase-compatible initial passwords and service-only keys', () => {
  expect(isValidInitialAdminPassword('correct horse battery staple')).toBe(true);
  expect(isValidInitialAdminPassword('short')).toBe(false);
  expect(isValidInitialAdminPassword('x'.repeat(73))).toBe(false);
  expect(isValidInitialAdminPassword(`क${'x'.repeat(70)}`)).toBe(false);
  expect(isServiceSecret('sb_secret_private-value')).toBe(true);
  const payload = Buffer.from(JSON.stringify({ role: 'service_role' })).toString('base64url');
  expect(isServiceSecret(`header.${payload}.signature`)).toBe(true);
  expect(isServiceSecret('sb_publishable_public-value')).toBe(false);
  expect(isServiceSecret('invalid')).toBe(false);
});

it('defaults to a dry run and requires an explicit apply option', () => {
  expect(parseProvisionArgs(['--project-ref', 'abcdefghijklmnopqrst', '--admin-id', 'gitesh_admin']))
    .toMatchObject({ apply: false, adminId: 'gitesh_admin', projectRef: 'abcdefghijklmnopqrst' });
  expect(parseProvisionArgs(['--project-ref', 'abcdefghijklmnopqrst', '--admin-id', 'ritesh_admin', '--apply']).apply)
    .toBe(true);
  expect(() => parseProvisionArgs(['--project-ref', 'abcdefghijklmnopqrst', '--admin-id', 'other_admin', '--apply']))
    .toThrow(/authorized administrator IDs/);
});

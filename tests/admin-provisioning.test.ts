import { EventEmitter } from 'node:events';
import { PassThrough } from 'node:stream';
import { expect, it, vi } from 'vitest';
import {
  askHidden,
  askVisible,
  formatProvisioningFailure,
  isServiceSecret,
  isValidInitialAdminPassword,
  normalizeAdminId,
  parseProvisionArgs,
  requestHostedAdminProvisioning,
  validateProjectRef,
  validateProjectUrl,
} from '../scripts/provision-hosted-admin.mjs';

it('uses the promise-based readline prompt and avoids the undefined .finally regression', async () => {
  const input = new PassThrough();
  const output = new PassThrough();
  const outputChunks: Buffer[] = [];
  output.on('data', (chunk: Buffer) => outputChunks.push(chunk));

  const answer = askVisible('Type project reference', { input, output });
  input.write('gwuygvbcdxdaoxmvtiuu\r\n');

  await expect(answer).resolves.toBe('gwuygvbcdxdaoxmvtiuu');
  expect(Buffer.concat(outputChunks).toString()).toContain('Type project reference');
  input.destroy();
  output.destroy();
});

it.each(['service key', 'initial password'])('reads a %s without echoing it and restores TTY mode', async (label) => {
  class FakeTtyInput extends EventEmitter {
    isTTY = true;
    rawModes: boolean[] = [];
    setRawMode(value: boolean) { this.rawModes.push(value); }
    resume() {}
    pause() {}
  }

  const input = new FakeTtyInput();
  const output = new PassThrough();
  const outputChunks: Buffer[] = [];
  output.on('data', (chunk: Buffer) => outputChunks.push(chunk));
  const secret = 'do-not-echo-this-secret-value';
  const answer = askHidden(`Enter ${label}`, { input: input as unknown as NodeJS.ReadStream, output });
  input.emit('data', Buffer.from(secret));
  input.emit('data', Buffer.from('\r'));

  await expect(answer).resolves.toBe(secret);
  expect(input.rawModes).toEqual([true, false]);
  expect(Buffer.concat(outputChunks).toString()).not.toContain(secret);
  output.destroy();
});

it('ignores a CRLF line feed split across events so it cannot submit the confirmation blank', async () => {
  class FakeTtyInput extends EventEmitter {
    isTTY = true;
    rawModes: boolean[] = [];
    setRawMode(value: boolean) { this.rawModes.push(value); }
    resume() {}
    pause() {}
  }

  const input = new FakeTtyInput();
  const output = new PassThrough();
  const first = askHidden('Initial password', { input: input as unknown as NodeJS.ReadStream, output });
  input.emit('data', Buffer.from('first-test-password'));
  input.emit('data', Buffer.from('\r'));
  await expect(first).resolves.toBe('first-test-password');

  let confirmationFinished = false;
  const confirmation = askHidden('Confirm password', { input: input as unknown as NodeJS.ReadStream, output })
    .then((value) => {
      confirmationFinished = true;
      return value;
    });
  await new Promise((resolve) => setTimeout(resolve, 150));
  input.emit('data', Buffer.from('\n'));
  expect(confirmationFinished).toBe(false);
  input.emit('data', Buffer.from('second-test-password\r'));

  await expect(confirmation).resolves.toBe('second-test-password');
  expect(input.rawModes).toEqual([true, false, true, false]);
  output.destroy();
});

it('reports the failing stage without exposing unexpected error contents', () => {
  const secret = 'sensitive-password-must-not-appear';
  const message = formatProvisioningFailure('password-confirmation', new Error(secret));
  expect(message).toContain('password-confirmation');
  expect(message).toContain('Credential values were not logged.');
  expect(message).not.toContain(secret);
});

it('can safely resume hosted admin provisioning without passing or changing a password', async () => {
  const rpc = vi.fn().mockResolvedValue({ data: 'ready', error: null });
  await expect(requestHostedAdminProvisioning({ rpc }, 'GITESH_ADMIN')).resolves.toBe('ready');
  expect(rpc).toHaveBeenCalledWith('provision_hosted_admin', {
    requested_email: 'admin-gitesh_admin@accounts.khet-kahani.invalid',
  });
  expect(JSON.stringify(rpc.mock.calls)).not.toContain('password');
});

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

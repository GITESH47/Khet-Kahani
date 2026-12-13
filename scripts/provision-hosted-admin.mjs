import { createClient } from '@supabase/supabase-js';
import { createInterface as createPromiseInterface } from 'node:readline/promises';
import { StringDecoder } from 'node:string_decoder';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const administrators = new Map([
  ['gitesh_admin', 'GITESH MANGULLE'],
  ['ritesh_admin', 'RITESH MANGULLE'],
]);
const safeErrorCodes = new Set([
  'email_exists', 'user_already_exists', 'PGRST202', 'PGRST116', '22023', '23505', '23514', '42501',
]);

class SafeProvisioningError extends Error {
  constructor(message, stage = 'startup') {
    super(message);
    this.stage = stage;
  }
}
const provisioningStages = new Set([
  'startup', 'project-url', 'project-confirmation', 'service-key', 'migration-and-account-check',
  'initial-password', 'password-confirmation', 'auth-user-creation', 'admin-role-finalization',
]);
let pendingTrailingLineFeed = false;

export function formatProvisioningFailure(stage, error) {
  const safeStage = provisioningStages.has(stage) ? stage : 'unknown';
  const detail = error instanceof SafeProvisioningError
    ? error.message
    : 'Unexpected failure. Credential values were not logged.';
  return `Admin provisioning stopped during ${safeStage}: ${detail}`;
}

function safeErrorCode(value) {
  return typeof value === 'string' && safeErrorCodes.has(value) ? value : 'unknown';
}

function safeFailure(message, code) {
  return new SafeProvisioningError(`${message} (code: ${safeErrorCode(code)})`);
}

export function normalizeAdminId(value) {
  if (typeof value !== 'string') throw new SafeProvisioningError('Use one of the authorized administrator IDs.');
  const adminId = value.trim().toLowerCase();
  if (!administrators.has(adminId)) throw new SafeProvisioningError('Use one of the authorized administrator IDs.');
  return adminId;
}

export function validateProjectRef(value) {
  if (typeof value !== 'string' || !/^[a-z0-9]{20}$/.test(value)) {
    throw new SafeProvisioningError('Provide the 20-character Supabase project reference.');
  }
  return value;
}

export function validateProjectUrl(value, projectRef) {
  let url;
  try {
    url = new URL(value);
  } catch {
    throw new SafeProvisioningError('Provide the Supabase HTTPS project URL.');
  }
  if (url.protocol !== 'https:' || url.hostname !== `${projectRef}.supabase.co`
    || url.port || url.username || url.password || url.pathname !== '/' || url.search || url.hash) {
    throw new SafeProvisioningError('The Supabase URL must match the explicitly selected project reference.');
  }
  return url.origin;
}

export function isValidInitialAdminPassword(value) {
  if (typeof value !== 'string' || /[\u0000-\u001f\u007f]/.test(value)) return false;
  const length = new TextEncoder().encode(value).length;
  return length >= 16 && length <= 72;
}

export function isServiceSecret(value) {
  if (typeof value !== 'string') return false;
  if (value.startsWith('sb_secret_')) return true;
  const payload = value.split('.')[1];
  if (!payload) return false;
  try {
    return JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')).role === 'service_role';
  } catch {
    return false;
  }
}

export function parseProvisionArgs(args) {
  const result = { help: false, apply: false, projectRef: null, adminId: null };
  for (let index = 0; index < args.length; index += 1) {
    const argument = args[index];
    if (argument === '--help' || argument === '-h') {
      result.help = true;
      continue;
    }
    if (argument === '--apply') {
      if (result.apply) throw new SafeProvisioningError('Do not repeat --apply.');
      result.apply = true;
      continue;
    }
    if (argument === '--project-ref' || argument === '--admin-id') {
      const value = args[index + 1];
      if (!value || value.startsWith('--')) throw new SafeProvisioningError(`${argument} requires a value.`);
      if (argument === '--project-ref') {
        if (result.projectRef) throw new SafeProvisioningError('Do not repeat --project-ref.');
        result.projectRef = validateProjectRef(value);
      } else {
        if (result.adminId) throw new SafeProvisioningError('Do not repeat --admin-id.');
        result.adminId = normalizeAdminId(value);
      }
      index += 1;
      continue;
    }
    throw new SafeProvisioningError('Unknown option. Use --help to see supported arguments.');
  }
  if (!result.help && (!result.projectRef || !result.adminId)) {
    throw new SafeProvisioningError('Both --project-ref and --admin-id are required.');
  }
  return result;
}

export async function askVisible(question, { input = process.stdin, output = process.stdout } = {}) {
  const terminal = createPromiseInterface({ input, output, historySize: 0 });
  try {
    return await terminal.question(question);
  } finally {
    terminal.close();
  }
}

export async function askHidden(question, { input = process.stdin, output = process.stdout } = {}) {
  if (!input.isTTY || typeof input.setRawMode !== 'function') {
    throw new SafeProvisioningError('Run --apply in an interactive terminal so credentials can be entered without echo.');
  }

  const decoder = new StringDecoder('utf8');
  let onData;
  let onEnd;
  let onError;
  let rawModeEnabled = false;
  const answer = new Promise((resolveAnswer, rejectAnswer) => {
    let value = '';
    let settled = false;
    const finish = (error) => {
      if (settled) return;
      settled = true;
      input.off('data', onData);
      input.off('end', onEnd);
      input.off('error', onError);
      if (error) rejectAnswer(error);
      else resolveAnswer(value);
    };
    onData = (chunk) => {
      const decoded = decoder.write(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
      for (let index = 0; index < decoded.length; index += 1) {
        const character = decoded[index];
        if (pendingTrailingLineFeed) {
          pendingTrailingLineFeed = false;
          if (character === '\n') continue;
        }
        if (character === '\u0003') return finish(new SafeProvisioningError('Credential prompt cancelled.'));
        if (character === '\r') {
          if (decoded[index + 1] === '\n') index += 1;
          else pendingTrailingLineFeed = true;
          return finish();
        }
        if (character === '\n') return finish();
        if (character === '\u007f' || character === '\b') {
          value = Array.from(value).slice(0, -1).join('');
        } else if (character >= ' ' && character !== '\u007f') {
          value += character;
        }
      }
    };
    onEnd = () => finish(new SafeProvisioningError('Credential input ended before the prompt was completed.'));
    onError = () => finish(new SafeProvisioningError('Credential input failed.'));
    input.on('data', onData);
    input.once('end', onEnd);
    input.once('error', onError);
  });

  try {
    input.setRawMode(true);
    rawModeEnabled = true;
    input.resume();
    output.write(`${question}: `);
    return await answer;
  } finally {
    input.off('data', onData);
    input.off('end', onEnd);
    input.off('error', onError);
    try {
      if (rawModeEnabled) input.setRawMode(false);
    } finally {
      input.pause();
      output.write('\n');
    }
  }
}

export async function requestHostedAdminProvisioning(client, adminId) {
  const normalizedAdminId = normalizeAdminId(adminId);
  const email = `admin-${normalizedAdminId}@accounts.khet-kahani.invalid`;
  let result;
  try {
    result = await client.rpc('provision_hosted_admin', { requested_email: email });
  } catch {
    throw new SafeProvisioningError('Hosted admin provisioning could not be confirmed. Existing credentials were not changed.');
  }

  if (result?.error) {
    throw safeFailure('Hosted admin provisioning stopped safely; review the account and database migration before retrying', result.error.code);
  }
  if (result?.data !== 'missing' && result?.data !== 'ready') {
    throw new SafeProvisioningError('Hosted admin provisioning returned an unexpected status. No credentials were logged.');
  }
  return result.data;
}

function usage() {
  console.log('Hosted administrator provisioning (default mode is dry run):');
  console.log('  npm run provision:hosted-admin -- --project-ref <ref> --admin-id <gitesh_admin|ritesh_admin>');
  console.log('  npm run provision:hosted-admin -- --project-ref <ref> --admin-id <gitesh_admin|ritesh_admin> --apply');
  console.log('Applying requires an interactive terminal, explicit project-ref confirmation, and a hidden initial-password prompt.');
}

async function applyProvisioning({ projectRef, adminId }) {
  if (!process.stdin.isTTY || typeof process.stdin.setRawMode !== 'function') {
    throw new SafeProvisioningError('Run --apply in an interactive terminal; no changes have been made.');
  }

  let stage = 'project-url';
  let initialPassword = '';
  let confirmation = '';
  try {
    const rawUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL
      || await askVisible('Supabase project URL');
    const url = validateProjectUrl(rawUrl.trim(), projectRef);
    console.log(`Selected administrator: ${adminId}`);
    console.log(`Selected project reference: ${projectRef}`);

    stage = 'project-confirmation';
    if ((await askVisible('Type the project reference to confirm')).trim() !== projectRef) {
      throw new SafeProvisioningError('Project confirmation did not match; no changes have been made.');
    }

    stage = 'service-key';
    const serviceKey = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY
      || await askHidden('Supabase server secret key');
    if (!isServiceSecret(serviceKey)) {
      throw new SafeProvisioningError('A valid Supabase server secret/service-role key is required.');
    }

    const client = createClient(url, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });

    // This read/ensure RPC first verifies that the safe migration is installed.
    // If the identity already exists, it finalizes its role without touching its password.
    stage = 'migration-and-account-check';
    console.log('Checking the hosted-admin migration and account state.');
    const initialStatus = await requestHostedAdminProvisioning(client, adminId);
    if (initialStatus === 'ready') {
      console.log(`Administrator ${adminId} is already provisioned or safely resumed. Its existing password was not changed.`);
      return;
    }

    stage = 'initial-password';
    console.log('No matching admin identity was found. Enter a new initial password when prompted.');
    initialPassword = await askHidden('Enter a new initial password (16–72 UTF-8 bytes; input is hidden)');
    if (!isValidInitialAdminPassword(initialPassword)) {
      throw new SafeProvisioningError('Use an initial password between 16 and 72 UTF-8 bytes.');
    }
    console.log('Initial password received. Enter it again to confirm.');

    stage = 'password-confirmation';
    confirmation = await askHidden('Enter the initial password again');
    if (initialPassword !== confirmation) {
      throw new SafeProvisioningError('The password entries did not match; no changes have been made.');
    }

    stage = 'auth-user-creation';
    console.log('Password confirmation accepted. Creating the Auth identity.');
    let created;
    try {
      created = await client.auth.admin.createUser({
        email: `admin-${adminId}@accounts.khet-kahani.invalid`,
        password: initialPassword,
        email_confirm: true,
        user_metadata: { full_name: administrators.get(adminId) },
        app_metadata: { khet_kind: 'admin' },
      });
    } catch {
      throw new SafeProvisioningError('Auth creation could not be confirmed. Rerun safely to resume; credentials were not logged.');
    } finally {
      initialPassword = '';
      confirmation = '';
    }

    if (created?.error) {
      const code = safeErrorCode(created.error.code);
      if (code === 'email_exists' || code === 'user_already_exists') {
        stage = 'admin-role-finalization';
        const resumedStatus = await requestHostedAdminProvisioning(client, adminId);
        if (resumedStatus === 'ready') {
          console.log(`Administrator ${adminId} is already provisioned or safely resumed. Its existing password was not changed.`);
          return;
        }
      }
      throw safeFailure('Supabase did not create the administrator Auth identity', code);
    }
    if (!created?.data?.user) {
      throw new SafeProvisioningError('Auth creation returned no account. Rerun safely to inspect before retrying.');
    }

    stage = 'admin-role-finalization';
    console.log('Auth identity created. Finalizing the admin role.');
    const finalStatus = await requestHostedAdminProvisioning(client, adminId);
    if (finalStatus !== 'ready') {
      throw new SafeProvisioningError('The Auth identity exists but role finalization is pending. Rerun after checking the database migration; do not delete the identity.');
    }
    console.log(`Provisioned ${adminId}. Its first login will require password rotation. Deliver the initial password privately; this tool did not save or print it.`);
  } catch (error) {
    const detail = error instanceof SafeProvisioningError
      ? error.message
      : 'Unexpected failure. Credential values were not logged.';
    throw new SafeProvisioningError(detail, stage);
  } finally {
    initialPassword = '';
    confirmation = '';
  }
}

async function main() {
  const options = parseProvisionArgs(process.argv.slice(2));
  if (options.help) return usage();
  if (!options.apply) {
    console.log(`Dry run only: would provision ${options.adminId} in Supabase project ${options.projectRef}. No connection or data changes were made.`);
    console.log('Add --apply to continue through interactive project confirmation and hidden credential prompts.');
    return;
  }
  await applyProvisioning(options);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch((error) => {
    console.error(formatProvisioningFailure(error?.stage, error));
    process.exitCode = 1;
  });
}

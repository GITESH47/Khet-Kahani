import { createClient } from '@supabase/supabase-js';
import { createInterface } from 'node:readline';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const administrators = new Map([
  ['gitesh_admin', 'GITESH MANGULLE'],
  ['ritesh_admin', 'RITESH MANGULLE'],
]);

export function normalizeAdminId(value) {
  if (typeof value !== 'string') throw new Error('Use one of the authorized administrator IDs.');
  const adminId = value.trim().toLowerCase();
  if (!administrators.has(adminId)) throw new Error('Use one of the authorized administrator IDs.');
  return adminId;
}

export function validateProjectRef(value) {
  if (typeof value !== 'string' || !/^[a-z0-9]{20}$/.test(value)) {
    throw new Error('Provide the 20-character Supabase project reference.');
  }
  return value;
}

export function validateProjectUrl(value, projectRef) {
  let url;
  try {
    url = new URL(value);
  } catch {
    throw new Error('Provide the Supabase HTTPS project URL.');
  }
  if (url.protocol !== 'https:' || url.hostname !== `${projectRef}.supabase.co`
    || url.port || url.username || url.password || url.pathname !== '/' || url.search || url.hash) {
    throw new Error('The Supabase URL must match the explicitly selected project reference.');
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
      if (result.apply) throw new Error('Do not repeat --apply.');
      result.apply = true;
      continue;
    }
    if (argument === '--project-ref' || argument === '--admin-id') {
      const value = args[index + 1];
      if (!value || value.startsWith('--')) throw new Error(`${argument} requires a value.`);
      if (argument === '--project-ref') {
        if (result.projectRef) throw new Error('Do not repeat --project-ref.');
        result.projectRef = validateProjectRef(value);
      } else {
        if (result.adminId) throw new Error('Do not repeat --admin-id.');
        result.adminId = normalizeAdminId(value);
      }
      index += 1;
      continue;
    }
    throw new Error(`Unknown option: ${argument}`);
  }
  if (!result.help && (!result.projectRef || !result.adminId)) {
    throw new Error('Both --project-ref and --admin-id are required.');
  }
  return result;
}

function usage() {
  console.log('Hosted administrator provisioning (default mode is dry run):');
  console.log('  npm run provision:hosted-admin -- --project-ref <ref> --admin-id <gitesh_admin|ritesh_admin>');
  console.log('  npm run provision:hosted-admin -- --project-ref <ref> --admin-id <gitesh_admin|ritesh_admin> --apply');
  console.log('Applying requires an interactive terminal, explicit project-ref confirmation, and a hidden initial-password prompt.');
}

function askVisible(question) {
  const terminal = createInterface({ input: process.stdin, output: process.stdout });
  return terminal.question(question).finally(() => terminal.close());
}

function askHidden(question) {
  const input = process.stdin;
  if (!input.isTTY || typeof input.setRawMode !== 'function') {
    throw new Error('Run --apply from an interactive terminal so secrets can be entered without echo.');
  }

  return new Promise((resolvePromise, rejectPromise) => {
    let value = '';
    const finish = (error) => {
      input.off('data', onData);
      input.setRawMode(false);
      input.pause();
      process.stdout.write('\n');
      if (error) rejectPromise(error);
      else resolvePromise(value);
    };
    const onData = (chunk) => {
      for (const character of chunk.toString('utf8')) {
        if (character === '\u0003') return finish(new Error('Provisioning cancelled.'));
        if (character === '\r' || character === '\n') return finish();
        if (character === '\u007f' || character === '\b') {
          value = Array.from(value).slice(0, -1).join('');
        } else if (character >= ' ' && character !== '\u007f') {
          value += character;
        }
      }
    };

    process.stdout.write(`${question}: `);
    input.setRawMode(true);
    input.resume();
    input.on('data', onData);
  });
}

async function applyProvisioning({ projectRef, adminId }) {
  if (!process.stdin.isTTY || typeof process.stdin.setRawMode !== 'function') {
    throw new Error('Run --apply from an interactive terminal; no changes have been made.');
  }

  const rawUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL || await askVisible('Supabase project URL');
  const url = validateProjectUrl(rawUrl.trim(), projectRef);
  console.log(`Selected administrator: ${adminId}`);
  console.log(`Selected project reference: ${projectRef}`);
  if ((await askVisible('Type the project reference to confirm')).trim() !== projectRef) {
    throw new Error('Project confirmation did not match; no changes have been made.');
  }

  const serviceKey = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || await askHidden('Supabase server secret key');
  if (!isServiceSecret(serviceKey)) throw new Error('A valid Supabase server secret/service-role key is required.');

  let initialPassword = await askHidden('Enter the initial password (16–72 characters; it will not be displayed)');
  if (!isValidInitialAdminPassword(initialPassword)) {
    initialPassword = '';
    throw new Error('Use an initial password between 16 and 72 UTF-8 bytes.');
  }
  const confirmation = await askHidden('Enter the initial password again');
  if (initialPassword !== confirmation) {
    initialPassword = '';
    throw new Error('The password entries did not match; no changes have been made.');
  }

  const client = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const email = `admin-${adminId}@accounts.khet-kahani.invalid`;
  const { data, error } = await client.auth.admin.createUser({
    email,
    password: initialPassword,
    email_confirm: true,
    user_metadata: { full_name: administrators.get(adminId) },
    app_metadata: { khet_kind: 'admin' },
  });
  initialPassword = '';
  if (error || !data.user) {
    const code = error?.code ?? 'unknown';
    if (code === 'email_exists' || code === 'user_already_exists') {
      throw new Error('This Auth identity already exists. It was not promoted, overwritten, or deleted.');
    }
    throw new Error(`Supabase Auth user creation failed (code: ${code}).`);
  }

  const { error: roleError } = await client.rpc('provision_password_account', {
    identity: data.user.id,
    requested_role: 'admin',
  });
  if (roleError) {
    const { error: cleanupError } = await client.auth.admin.deleteUser(data.user.id);
    if (cleanupError) {
      throw new Error(`Role provisioning failed (code: ${roleError.code ?? 'unknown'}); Auth-user rollback also failed (code: ${cleanupError.code ?? 'unknown'}). Check this new identity before retrying.`);
    }
    throw new Error(`Role provisioning failed (code: ${roleError.code ?? 'unknown'}); the newly created Auth user was rolled back.`);
  }

  console.log(`Provisioned ${adminId}. Its first login will require password rotation. Deliver the initial password privately; this tool did not save or print it.`);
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
    console.error(`Admin provisioning stopped: ${error instanceof Error ? error.message : 'unexpected error'}`);
    process.exitCode = 1;
  });
}

import { createClient } from '@supabase/supabase-js';
import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const accounts = { gitesh_admin: 'GITESH MANGULLE', ritesh_admin: 'RITESH MANGULLE' };
const directory = join(process.env.LOCALAPPDATA || homedir(), 'KhetKahani');
const vault = join(directory, 'local-admin-credentials.json');
mkdirSync(directory, { recursive: true, mode: 0o700 });
if (!existsSync(vault)) {
  const generated = Object.fromEntries(Object.keys(accounts).map((name) => [name, randomBytes(24).toString('base64url') + 'A7!']));
  writeFileSync(vault, JSON.stringify(generated, null, 2) + '\n', { flag: 'wx', mode: 0o600 });
}
console.log(`Credential file: ${vault}`);

if (process.argv.includes('--apply')) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key?.startsWith('sb_secret_') || !['localhost', '127.0.0.1', '[::1]'].includes(new URL(url).hostname)) {
    console.error('Use a migrated loopback Supabase project and its private secret key.');
    process.exit(1);
  }
  const saved = JSON.parse(readFileSync(vault, 'utf8'));
  const client = createClient(url, key, { auth: { persistSession: false } });
  for (const [name, display] of Object.entries(accounts)) {
    if (typeof saved[name] !== 'string' || saved[name].length < 20) throw new Error('Invalid local credential file');
    const result = await client.auth.admin.createUser({
      email: `admin-${name}@accounts.khet-kahani.invalid`, password: saved[name], email_confirm: true,
      user_metadata: { full_name: display }, app_metadata: { khet_kind: 'admin' },
    });
    if (result.error || !result.data.user) {
      console.error(`Could not create ${name}. Existing identities are left intact.`);
      process.exitCode = 1;
      continue;
    }
    const role = await client.rpc('provision_password_account', { identity: result.data.user.id, requested_role: 'admin' });
    if (role.error) {
      await client.auth.admin.deleteUser(result.data.user.id);
      console.error(`Could not provision the administrator role for ${name}. Apply all migrations first.`);
      process.exitCode = 1;
      continue;
    }
    console.log(`Provisioned ${name} with mandatory first-login password rotation.`);
  }
}

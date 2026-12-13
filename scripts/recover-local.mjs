import { mkdir, writeFile, unlink } from 'node:fs/promises';
import { randomBytes } from 'node:crypto';
import { join } from 'node:path';
import { backendPort, loadLocalSettings, privateDirectory } from './local/settings.mjs';

const identity = process.argv[2]?.trim().toLowerCase().replace(/[\s-]/g,'');
const number = /^(?:\+91)?([6-9]\d{9})$/.exec(identity ?? '');
const prefix = number ? `mobile-91${number[1]}` : ['gitesh_admin','ritesh_admin'].includes(identity) ? `admin-${identity}` : null;
if (!prefix) throw new Error('Supply a valid mobile number or local administrator username.');
const settings = await loadLocalSettings();
const password = randomBytes(27).toString('base64url')+'A7!';
await mkdir(privateDirectory,{recursive:true,mode:0o700});
const file = join(privateDirectory,`recovery-${Date.now()}-${randomBytes(4).toString('hex')}.json`);
await writeFile(file,JSON.stringify({ identity,password }, null, 2)+'\n',{flag:'wx',mode:0o600});
let response;
try {
  response = await fetch(`http://127.0.0.1:${backendPort}/local/recover`,{
    method:'POST',headers:{authorization:`Bearer ${settings.secret}`,'x-khet-local-gateway':settings.gateway,'content-type':'application/json'},
    body:JSON.stringify({email:`${prefix}@accounts.khet-kahani.invalid`,password}),
  });
} catch {
  throw new Error(`The recovery response was interrupted. Keep ${file} private until you verify the result.`);
}
if (!response.ok) {
  await unlink(file);
  throw new Error('Recovery rejected by the local database. Check the account and running server.');
}
console.log(`Replacement password saved locally. Prior sessions were revoked. Open ${file} privately.`);

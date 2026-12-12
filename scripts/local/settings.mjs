import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { chmod, lstat, mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { randomBytes } from 'node:crypto';
import { homedir } from 'node:os';
import { resolve, join } from 'node:path';

export const dataDirectory = resolve(process.env.KHET_LOCAL_DATA ?? '.local-backend');
export const backendPort = Number(process.env.KHET_DB_PORT ?? 54321);
export const privateDirectory = join(process.env.LOCALAPPDATA || homedir(), 'KhetKahani');
export const adminFile = process.env.KHET_LOCAL_ADMIN_FILE ?? join(privateDirectory, 'local-admin-credentials.json');
const random = () => randomBytes(32).toString('base64url');

async function privateJson(path, create) {
  try { return JSON.parse(await readFile(path,'utf8')); }
  catch (error) {
    if (error.code !== 'ENOENT') throw error;
    const value = create();
    try { await writeFile(path,JSON.stringify(value,null,2)+'\n',{flag:'wx',mode:0o600}); }
    catch (race) { if (race.code === 'EEXIST') return JSON.parse(await readFile(path,'utf8')); throw race; }
    return value;
  }
}

async function protectDataDirectory() {
  const stat = await lstat(dataDirectory);
  if (!stat.isDirectory() || stat.isSymbolicLink()) throw new Error('Use a dedicated local database directory.');
  if ((await readdir(dataDirectory)).some((name) => name !== 'keys.json' && name !== 'postgres')) {
    throw new Error('The local database directory contains unrelated files.');
  }
  if (process.platform !== 'win32') {
    await chmod(dataDirectory, 0o700);
    return;
  }
  const run = promisify(execFile);
  const who = await run('whoami.exe', ['/user', '/fo', 'csv', '/nh'], { windowsHide: true });
  const sid = who.stdout.match(/S-1-(?:[0-9]+-)+[0-9]+/)?.[0];
  if (!sid) throw new Error('Could not identify the local Windows account.');
  await run('icacls.exe', [dataDirectory, '/grant:r', `*${sid}:(OI)(CI)F`, '*S-1-5-18:(OI)(CI)F', '/inheritance:r'], { windowsHide: true });
}

export async function loadLocalSettings() {
  await mkdir(dataDirectory,{recursive:true,mode:0o700});
  await protectDataDirectory();
  await mkdir(privateDirectory,{recursive:true,mode:0o700});
  return privateJson(join(dataDirectory,'keys.json'), () => ({
    gateway: random(), jwt: random(), captcha: random(), recovery: random(), cleanup: random(), publishable: 'sb_publishable_'+random(), secret: 'sb_secret_'+random(),
  }));
}

export function loadLocalAdmins() {
  return privateJson(adminFile, () => ({
    gitesh_admin: random()+'A7!', ritesh_admin: random()+'A7!',
  }));
}

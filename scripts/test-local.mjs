import { mkdtemp, realpath, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { randomBytes } from 'node:crypto';
import { spawn } from 'node:child_process';

const root = await realpath(tmpdir());
const folder = await mkdtemp(join(root,'khet-browser-'));
const env = { ...process.env, KHET_LOCAL_DATA: join(folder,'db'), KHET_LOCAL_ADMIN_FILE:join(folder,'admins.json'),
  KHET_TEST_BUILD:'1', KHET_DB_PORT:'54322', KHET_TEST_PASSWORD:randomBytes(18).toString('base64url')+'A7!',
  KHET_FOUNDER_TEST_PASSWORD:randomBytes(18).toString('base64url')+'A7!', KHET_COFOUNDER_TEST_PASSWORD:randomBytes(18).toString('base64url')+'A7!' };
const isolatedBuild = process.env.KHET_TEST_BUILD === '1';
const rawArgs = process.argv.slice(2);
const production = rawArgs.includes('--production') || process.env.KHET_E2E_PRODUCTION === '1';
const focusedArgs = rawArgs.filter((arg) => arg !== '--production');
let stopLocalService;

if (production) {
  if (!isolatedBuild) delete env.KHET_TEST_BUILD;
  env.KHET_E2E_PRODUCTION = '1';
  env.NODE_ENV = 'production';
  process.env.KHET_LOCAL_DATA = env.KHET_LOCAL_DATA;
  process.env.KHET_LOCAL_ADMIN_FILE = env.KHET_LOCAL_ADMIN_FILE;
  process.env.KHET_DB_PORT = env.KHET_DB_PORT;
  const [{ startService }, settings] = await Promise.all([
    import('./local/service.mjs'), import('./local/settings.mjs'),
  ]);
  const localSettings = await settings.loadLocalSettings();
  const admins = await settings.loadLocalAdmins();
  stopLocalService = await startService(settings.dataDirectory, localSettings, settings.backendPort, admins);
  Object.assign(env, {
    NEXT_PUBLIC_SUPABASE_URL: `http://127.0.0.1:${settings.backendPort}`,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: localSettings.publishable,
    SUPABASE_SECRET_KEY: localSettings.secret,
    KHET_LOCAL_GATEWAY: localSettings.gateway,
    CAPTCHA_SECRET: localSettings.captcha,
    ACCOUNT_RECOVERY_SECRET: localSettings.recovery,
    MANDI_CLEANUP_SECRET: localSettings.cleanup,
  });
}

function run(args) {
  return new Promise((resolve,reject) => {
    const child = spawn(process.execPath,[join('node_modules','playwright','cli.js'),'test','--config','playwright.live.config.ts',...args],{stdio:'inherit',env});
    child.once('error',reject);
    child.once('exit',(code) => code ? reject(new Error('Local browser suite failed')) : resolve());
  });
}
try {
  if (focusedArgs.length) {
    await run(focusedArgs);
  } else {
    await run(['--grep-invert','persists after process restart']);
    await run(['--grep','persists after process restart']);
  }
} finally {
  await stopLocalService?.();
  if (dirname(await realpath(folder)) !== root) throw new Error('Unexpected fixture directory');
  await rm(folder,{recursive:true,maxRetries:5,retryDelay:300});
}

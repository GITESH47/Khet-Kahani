import { spawn } from 'node:child_process';
import { join } from 'node:path';
import { backendPort, dataDirectory, loadLocalSettings, loadLocalAdmins, adminFile } from './local/settings.mjs';
import { startService } from './local/service.mjs';

if (process.env.NODE_ENV === 'production') throw new Error('The local backend requires a development process.');
const args = process.argv.slice(2);
const port = args.length ? Number(args[1]) : 3000;
if ((args.length && (args.length !== 2 || !['--port','-p'].includes(args[0])))
  || !Number.isInteger(port) || port <= 0 || port >= 65536) {
  throw new Error('Usage: npm run dev -- --port 3000. The local web listener always binds to loopback.');
}
const settings = await loadLocalSettings();
const stop = await startService(dataDirectory, settings, backendPort, await loadLocalAdmins());
console.log(`Local PostgreSQL directory: ${dataDirectory}`);
console.log(`Local administrator passwords: ${adminFile}`);
const nextArgs = ['dev', '--hostname','127.0.0.1','--port',String(port)];
if (process.env.KHET_NEXT_WEBPACK === '1') nextArgs.push('--webpack');
const child = spawn(process.execPath, [join('node_modules','next','dist','bin','next'), ...nextArgs], {
  stdio: 'inherit',
  env: { ...process.env, NEXT_PUBLIC_SUPABASE_URL: `http://127.0.0.1:${backendPort}`,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: settings.publishable, SUPABASE_SECRET_KEY: settings.secret,
    KHET_LOCAL_GATEWAY: settings.gateway, CAPTCHA_SECRET: settings.captcha, ACCOUNT_RECOVERY_SECRET: settings.recovery,
    MANDI_CLEANUP_SECRET:settings.cleanup },
});
let shutdown;
const finish = () => shutdown ??= stop();
for (const signal of ['SIGINT','SIGTERM']) process.on(signal, () => child.kill());
child.once('error', async (error) => {
  console.error(error.message);
  await finish();
  process.exitCode=1;
});
child.once('exit', async (code) => {
  await finish();
  process.exitCode=code ?? 0;
});

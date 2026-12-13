import { supabaseRequestOptions } from '@/lib/supabase/request-options';
import { createHmac, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import { getSupabaseConfig } from '@/lib/supabase/server';
import { readSupabaseSecretKeyFromEnvironment } from '@/lib/supabase/config';

export const captchaCookie = 'khet-captcha';

function secret() {
  const value = process.env.CAPTCHA_SECRET;
  return value && value.length >= 32 ? value : null;
}

export function passwordService() {
  const config = getSupabaseConfig();
  const key = readSupabaseSecretKeyFromEnvironment();
  return config && key ? createClient(config.url, key, {
    ...supabaseRequestOptions(config.url),
    auth: { persistSession: false, autoRefreshToken: false },
  }) : null;
}

export function captchaReady() {
  return Boolean(secret());
}

function recoverySecret() {
  const value = process.env.ACCOUNT_RECOVERY_SECRET;
  return value && value.length >= 32 ? value : null;
}

export function recoveryReady() {
  return Boolean(recoverySecret());
}

export function passwordAuthReady(registration = false) {
  return Boolean(passwordService()) && captchaReady() && (!registration || recoveryReady());
}

export function createRecoveryCode() {
  const value = randomBytes(16).toString('hex').toUpperCase();
  const code = value.match(/.{8}/g)?.join('-');
  const key = recoverySecret();
  return code && key ? { code, hash: createHmac('sha256', key).update(`recovery:v1:${value}`).digest('hex') } : null;
}

export function recoveryCodeHash(raw: unknown) {
  if (typeof raw !== 'string') return null;
  const value = raw.replace(/[\s-]/g, '').toUpperCase();
  const key = recoverySecret();
  return key && /^[A-F0-9]{32}$/.test(value)
    ? createHmac('sha256', key).update(`recovery:v1:${value}`).digest('hex')
    : null;
}

function digest(value: string) {
  const key = secret();
  return key ? createHmac('sha256', key).update(value).digest('hex') : null;
}

export function makeCaptcha() {
  const left = randomInt(2, 20);
  const right = randomInt(2, 20);
  const answer = String(left + right);
  const prompt = `${left} + ${right}`;
  const nonce = randomBytes(16).toString('hex');
  const expires = Date.now() + 300_000;
  const mac = digest(`captcha:${nonce}:${expires}:${answer}`);
  return mac ? { answer, prompt, token: `${nonce}.${expires}.${mac}` } : null;
}

export function checkCaptcha(token: string | undefined, raw: unknown, now = Date.now()) {
  if (!token || typeof raw !== 'string' || raw.length > 20) return null;
  const match = /^([a-f0-9]{32})\.(\d{13})\.([a-f0-9]{64})$/.exec(token);
  const answer = raw.trim().toUpperCase();
  if (!match || !/^\d{1,2}$/.test(answer) || Number(match[2]) <= now) return null;
  const expected = digest(`captcha:${match[1]}:${match[2]}:${answer}`);
  return expected && timingSafeEqual(Buffer.from(match[3], 'hex'), Buffer.from(expected, 'hex')) ? match[1] : null;
}

export type AttemptResult = 'allowed' | 'limited' | 'unavailable';

export async function takeAttempt(flow: string, key: string, max = 8, seconds = 900): Promise<AttemptResult> {
  const client = passwordService();
  const hashed = digest(`attempt:${flow}:${key}`);
  if (!client || !hashed) return 'unavailable';
  const { data, error } = await client.rpc('take_password_attempt', {
    flow, hashed_key: hashed, max_attempts: max, window_seconds: seconds,
  });
  if (error) {
    console.error('[auth] Password rate-limit database check failed.', { flow, code: error.code ?? 'unknown' });
    return 'unavailable';
  }
  return data === true ? 'allowed' : 'limited';
}

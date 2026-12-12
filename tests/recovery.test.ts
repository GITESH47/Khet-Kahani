import type { PGlite } from '@electric-sql/pglite';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { createRecoveryCode, recoveryCodeHash } from '../src/lib/auth/server-password';
import { asUser, first, marketplaceDb } from './helpers/marketplace-db';

let priorSecret: string | undefined;
let db: PGlite;

beforeAll(async () => {
  db = await marketplaceDb([
    '20261201000500_shops', '20261201000600_engagement', '20261201000700_admin', '20261201000800_branding',
    '20261201000900_policy_acceptance', '20261201001000_locations', '20261201001100_hardening',
    '20261201001200_gallery', '20261201001300_marketplace_views', '20261201001400_contacts',
    '20261201001500_password_auth', '20261201001900_recovery_and_account_erasure',
  ]);
}, 30_000);

afterAll(async () => { await db?.close(); });

afterEach(() => {
  if (priorSecret === undefined) delete process.env.ACCOUNT_RECOVERY_SECRET;
  else process.env.ACCOUNT_RECOVERY_SECRET = priorSecret;
});

describe('account recovery codes', () => {
  it('generates a one-time code and stores only a keyed hash', () => {
    priorSecret = process.env.ACCOUNT_RECOVERY_SECRET;
    process.env.ACCOUNT_RECOVERY_SECRET = 'test-recovery-secret-that-is-long-enough';
    const code = createRecoveryCode();
    expect(code?.code).toMatch(/^[A-F0-9]{8}(?:-[A-F0-9]{8}){3}$/);
    expect(code?.hash).toMatch(/^[a-f0-9]{64}$/);
    expect(recoveryCodeHash(code?.code)).toBe(code?.hash);
    expect(recoveryCodeHash(code?.code?.replaceAll('-', ' '))).toBe(code?.hash);
    expect(recoveryCodeHash('not-a-recovery-code')).toBeNull();
  });

  it('claims a matching code once and releases or consumes the claim safely', async () => {
    const recoveryHash = 'a'.repeat(64);
    const firstClaim = '10000000-0000-0000-0000-000000000001';
    const secondClaim = '10000000-0000-0000-0000-000000000002';
    await db.query('insert into public.account_recovery_codes(user_id,recovery_hash) values($1,$2)', [first, recoveryHash]);

    await db.exec('set role service_role');
    try {
      const email = 'mobile-919000000001@accounts.khet-kahani.invalid';
      const claimed = await db.query<{ identity: string | null }>('select public.claim_account_recovery($1,$2,$3) as identity', [email, recoveryHash, firstClaim]);
      expect(claimed.rows[0].identity).toBe(first);
      const concurrent = await db.query<{ identity: string | null }>('select public.claim_account_recovery($1,$2,$3) as identity', [email, recoveryHash, secondClaim]);
      expect(concurrent.rows[0].identity).toBeNull();
      const released = await db.query<{ finished: boolean }>('select public.finish_account_recovery($1,$2,false) as finished', [first, firstClaim]);
      expect(released.rows[0].finished).toBe(true);
      const retried = await db.query<{ identity: string | null }>('select public.claim_account_recovery($1,$2,$3) as identity', [email, recoveryHash, secondClaim]);
      expect(retried.rows[0].identity).toBe(first);
      const consumed = await db.query<{ finished: boolean }>('select public.finish_account_recovery($1,$2,true) as finished', [first, secondClaim]);
      expect(consumed.rows[0].finished).toBe(true);
      const { rows } = await db.query('select user_id from public.account_recovery_codes where user_id=$1', [first]);
      expect(rows).toHaveLength(0);
    } finally {
      await db.exec('reset role');
    }
  });

  it('does not expose recovery hashes to signed-in users and cascades codes with deleted accounts', async () => {
    await db.query('insert into public.account_recovery_codes(user_id,recovery_hash) values($1,$2)', [first, 'b'.repeat(64)]);
    await asUser(db, first, async () => {
      await expect(db.query('select recovery_hash from public.account_recovery_codes')).rejects.toMatchObject({ code: '42501' });
    });
    await db.query('delete from auth.users where id=$1', [first]);
    const { rows } = await db.query('select user_id from public.account_recovery_codes where user_id=$1', [first]);
    expect(rows).toHaveLength(0);
  });

  it('grants service-role media metadata reads needed for account erasure', async () => {
    await db.exec('set role service_role');
    try {
      await db.query('select id,photo_path from public.farmer_profiles where id=$1', [first]);
      await db.query('select farmer_id,photo_path from public.seed_listings where farmer_id=$1', [first]);
      await db.query('select shop_id,photo_path from public.shop_products where shop_id=$1', [first]);
      await db.query('select owner_id,photo_path from public.marketplace_photos where owner_id=$1', [first]);
    } finally {
      await db.exec('reset role');
    }
  });

  it('keeps admin account erasure restricted to administrators', async () => {
    await asUser(db, first, async () => {
      await expect(db.query('select public.admin_record_account_deletion($1)', ['00000000-0000-0000-0000-000000000003']))
        .rejects.toMatchObject({ code: '42501' });
    });
  });
});

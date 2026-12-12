import 'server-only';
import { passwordService } from './server-password';

type Service = NonNullable<ReturnType<typeof passwordService>>;

async function photoPaths(service: Service, table: string, column: string, userId: string) {
  const paths: string[] = [];
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await service.from(table).select('photo_path').eq(column, userId).range(offset, offset + 999);
    if (error || !data) {
      console.error(`[account-erasure] Media query ${table} failed (${error?.code ?? 'empty response'}).`);
      return null;
    }
    paths.push(...(data as { photo_path: string | null }[]).map(({ photo_path }) => photo_path).filter((path): path is string => Boolean(path)));
    if (data.length < 1000) return paths;
  }
}

async function profilePhoto(service: Service, table: string, userId: string) {
  const { data, error } = await service.from(table).select('photo_path').eq('id', userId).maybeSingle();
  if (error) console.error(`[account-erasure] Profile photo query ${table} failed (${error.code ?? 'unknown'}).`);
  return error ? null : (data as { photo_path?: string | null } | null)?.photo_path ?? '';
}

async function removePhotos(service: Service, bucket: string, paths: string[]) {
  const unique = [...new Set(paths)];
  for (let index = 0; index < unique.length; index += 100) {
    const { error } = await service.storage.from(bucket).remove(unique.slice(index, index + 100));
    if (error) return false;
  }
  return true;
}

export async function eraseMarketplaceAccount(userId: string) {
  const service = passwordService();
  if (!service) return false;
  let stage = 'account lookup';
  try {
    const { data: account, error: accountError } = await service.from('account_roles').select('role').eq('user_id', userId).maybeSingle();
    if (accountError || !account || !['farmer', 'shopkeeper'].includes(account.role)) {
      console.error(`[account-erasure] ${stage} failed (${accountError?.code ?? 'not eligible'}).`);
      return false;
    }

    const farmer = account.role === 'farmer';
    stage = 'media metadata lookup';
    const [profile, listings, catalogue, gallery] = await Promise.all([
      profilePhoto(service, farmer ? 'farmer_profiles' : 'shops', userId),
      farmer ? photoPaths(service, 'seed_listings', 'farmer_id', userId) : Promise.resolve([]),
      farmer ? Promise.resolve([]) : photoPaths(service, 'shop_products', 'shop_id', userId),
      photoPaths(service, 'marketplace_photos', 'owner_id', userId),
    ]);
    if (profile === null || listings === null || catalogue === null || gallery === null) {
      console.error(`[account-erasure] ${stage} failed.`);
      return false;
    }
    stage = 'private media cleanup';
    const removed = farmer
      ? await Promise.all([
        removePhotos(service, 'farmer-photos', profile ? [profile] : []),
        removePhotos(service, 'seed-photos', [...listings, ...gallery]),
      ])
      : await Promise.all([
        removePhotos(service, 'shop-photos', profile ? [profile] : []),
        removePhotos(service, 'product-photos', [...catalogue, ...gallery]),
      ]);
    if (removed.some((success) => !success)) {
      console.error(`[account-erasure] ${stage} failed.`);
      return false;
    }
    stage = 'authentication identity deletion';
    const { error: deletionError } = await service.auth.admin.deleteUser(userId);
    if (deletionError) console.error(`[account-erasure] ${stage} failed (${deletionError.status ?? 'unknown'}): ${deletionError.message}`);
    return !deletionError;
  } catch {
    console.error(`[account-erasure] ${stage} failed.`);
    return false;
  }
}

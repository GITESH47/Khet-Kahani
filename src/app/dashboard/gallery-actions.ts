'use server';

import { revalidatePath } from 'next/cache';
import { requireAccount } from '@/lib/auth/session';
import { asUuid } from '@/lib/mandi/model';
import { validateImage } from '@/lib/uploads/image';

type State = '' | 'saved' | 'invalid' | 'failed';

export async function managePhoto(kind: 'seed' | 'product', target: string, _old: State, form: FormData): Promise<State> {
  if ((kind !== 'seed' && kind !== 'product') || !asUuid(target)) return 'invalid';
  const { client, user } = await requireAccount(kind === 'seed' ? 'farmer' : 'shopkeeper');
  const storage = client.storage.from(kind === 'seed' ? 'seed-photos' : 'product-photos');
  const field = `${kind}_id`;
  const operation = form.get('operation');

  if (operation === 'delete') {
    const id = asUuid(form.get('id'));
    if (!id) return 'invalid';
    const { data, error } = await client.from('marketplace_photos').delete()
      .eq('id', id).eq('owner_id', user.id).eq(field, target).select('photo_path').maybeSingle();
    if (error || !data) return 'failed';
    await storage.remove([data.photo_path]);
  } else {
    const image = await validateImage(form.get('photo'));
    if (!image) return 'invalid';
    const table = kind === 'seed' ? 'seed_listings' : 'shop_products';
    const owner = kind === 'seed' ? 'farmer_id' : 'shop_id';
    const { data: parent } = await client.from(table).select('id').eq('id', target).eq(owner, user.id).maybeSingle();
    if (!parent) return 'failed';
    const path = `${user.id}/${crypto.randomUUID()}.${image.extension}`;
    const { error: uploadError } = await storage.upload(path, image.file, { contentType: image.file.type });
    if (uploadError) return 'failed';
    const { error } = await client.from('marketplace_photos').insert({ owner_id: user.id, [field]: target, photo_path: path });
    if (error) {
      await storage.remove([path]);
      return 'failed';
    }
  }
  revalidatePath(kind === 'seed' ? '/dashboard/seeds' : '/dashboard/shop');
  revalidatePath(kind === 'seed' ? '/seeds/[id]' : '/shops/[id]', 'page');
  return 'saved';
}

export const targetTables = {
  farmer: 'farmer_profiles', seed: 'seed_listings', shop: 'shops', product: 'shop_products', review: 'reviews',
} as const;
export type TargetKind = keyof typeof targetTables;
export type ReviewTarget = 'farmer' | 'shop';
export const reasons = ['fake', 'incorrect', 'spam', 'photo', 'fraud', 'prohibited', 'abuse'] as const;

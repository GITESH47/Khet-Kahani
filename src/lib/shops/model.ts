export const shopColumns = 'id,display_owner,name,description,address,district,tehsil,village,pin,latitude,longitude,hours,website_url,contact_consent,contact_phone,photo_path';

export type Shop = {
  id: string; display_owner: boolean; name: string; description: string; address: string;
  district: string; tehsil: string | null; village: string | null; pin: string | null; latitude: number | null;
  longitude: number | null; hours: string | null; website_url: string | null; contact_consent: boolean; contact_phone: string | null;
  photo_path: string;
};

export type Product = {
  id: string; shop_id: string; name: string; company: string; category: string; description: string;
  price: number; in_stock: boolean; pack_size: string | null; price_unit: string | null; photo_path: string;
};

export type ShopResult = Pick<Shop, 'id' | 'name' | 'address' | 'district' | 'tehsil' | 'village' | 'pin' | 'hours' | 'website_url' | 'contact_phone'> & {
  product_id: string | null; product_name: string | null; product_company: string | null; product_category: string | null;
  product_price: number | null; product_price_unit: string | null; product_pack_size: string | null;
  product_in_stock: boolean | null; product_photo_path: string | null;
  product_count: number; matching_count: number; distance_km: number | null;
};

export function directionsUrl(shop: Shop) {
  if (shop.latitude !== null && shop.longitude !== null) {
    const url = new URL('https://www.openstreetmap.org/');
    url.searchParams.set('mlat', String(shop.latitude));
    url.searchParams.set('mlon', String(shop.longitude));
    url.hash = `map=17/${shop.latitude}/${shop.longitude}`;
    return url.href;
  }
  const url = new URL('https://www.openstreetmap.org/search');
  url.searchParams.set('query', [shop.address, shop.village, shop.tehsil, shop.district, shop.pin].filter(Boolean).join(', '));
  return url.href;
}

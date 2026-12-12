import type { MetadataRoute } from 'next';

export default function sitemap(): MetadataRoute.Sitemap {
  const origin = process.env.NEXT_PUBLIC_SITE_URL;
  if (!origin) return [];
  return ['/', '/mandi', '/seeds', '/shops', '/about', '/contact', '/privacy', '/terms', '/standards', '/disclaimer']
    .map((path) => ({ url: new URL(path, origin).href }));
}

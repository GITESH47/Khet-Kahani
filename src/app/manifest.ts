import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: 'Khet Kahani',
    short_name: 'Khet Kahani',
    description: 'Mandi rates, seed listings and agricultural shops in Madhya Pradesh.',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    background_color: '#F8FAF5',
    theme_color: '#04351D',
    lang: 'hi',
    icons: [
      { src: '/images/app-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/images/app-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
    ],
  };
}

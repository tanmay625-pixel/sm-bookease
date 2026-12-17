import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'BookMi Partner',
    short_name: 'BookMi Partner',
    description: 'Salon appointment booking — scan, book, done.',
    start_url: '/sign-in',
    scope: '/',
    display: 'standalone',
    background_color: '#090b0c',
    theme_color: '#006045',
    icons: [
      {
        src: '/icon-192x192.png',
        sizes: '648x648',
        type: 'image/png',
        purpose: 'maskable',
      },
      {
        src: '/icon-512x512.png',
        sizes: '648x648',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/mobile-icon.png',
        sizes: '1080x1080',
        type: 'image/png',
        purpose: 'any',
      },
    ],
  };
}

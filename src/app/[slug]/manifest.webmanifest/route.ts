import { NextResponse } from 'next/server';

const icons = [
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
];

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> },
) {
  const { slug } = await context.params;

  return NextResponse.json(
    {
      name: 'BookMi',
      short_name: 'BookMi',
      description: 'Salon appointment booking — scan, book, done.',
      start_url: `/${slug}/book`,
      scope: `/${slug}/`,
      display: 'standalone',
      background_color: '#090b0c',
      theme_color: '#006045',
      icons,
    },
    {
      headers: {
        'Cache-Control': 'public, max-age=0, must-revalidate',
      },
    },
  );
}

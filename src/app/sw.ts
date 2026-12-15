import { defaultCache } from '@serwist/next/worker';
import type { PrecacheEntry, SerwistGlobalConfig } from 'serwist';
import { NetworkFirst, NetworkOnly, Serwist } from 'serwist';

// Extend ServiceWorkerGlobalScope with Serwist's injected manifest
declare global {
  interface WorkerGlobalScope extends SerwistGlobalConfig {
    __SW_MANIFEST: (PrecacheEntry | string)[] | undefined;
  }
}

declare const self: WorkerGlobalScope;

const serwist = new Serwist({
  precacheEntries: self.__SW_MANIFEST,
  skipWaiting: true,
  clientsClaim: true,
  navigationPreload: true,
  runtimeCaching: [
    // Never cache Server Actions, RSC payloads, router prefetches, or Clerk auth requests
    {
      matcher: ({ request, url }) =>
        request.method !== 'GET' ||
        request.headers.get('RSC') === '1' ||
        request.headers.get('Next-Router-Prefetch') === '1' ||
        request.headers.has('Next-Action') ||
        url.pathname.startsWith('/__clerk'),
      handler: new NetworkOnly(),
    },
    // Never intercept Supabase REST / Realtime calls
    {
      matcher: ({ url }) => url.hostname.endsWith('.supabase.co'),
      handler: new NetworkOnly(),
    },
    // Network-first for navigation requests (HTML pages) — always go to server first
    {
      matcher: ({ request }) => request.mode === 'navigate',
      handler: new NetworkFirst({
        cacheName: 'pages-cache',
        networkTimeoutSeconds: 3,
      }),
    },
    // Network-first for API routes (fresh data matters)
    {
      matcher: /^\/api\//,
      handler: new NetworkFirst({
        cacheName: 'api-cache',
        networkTimeoutSeconds: 10,
      }),
    },
    // Cache-first / SWR for static assets via defaultCache
    ...defaultCache,
  ],
});

serwist.addEventListeners();

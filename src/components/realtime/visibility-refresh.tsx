'use client';

import { useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { dispatchSalonRefresh } from '@/lib/realtime/salon-sync';

const REFRESH_THROTTLE_MS = 2000;

/**
 * Lightweight zero-WebSocket refresh listener for Customer portal pages.
 * Refreshes RSC data and notifies client availability widgets when the user
 * returns to the tab/PWA or reconnects to the network.
 */
export function VisibilityRefresh() {
  const router = useRouter();
  const lastRefreshAtRef = useRef<number>(0);

  useEffect(() => {
    lastRefreshAtRef.current = Date.now();

    function handleActive() {
      if (document.visibilityState === 'hidden') return;
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
      if (Date.now() - lastRefreshAtRef.current < REFRESH_THROTTLE_MS) return;

      lastRefreshAtRef.current = Date.now();
      router.refresh();
      dispatchSalonRefresh();
    }

    document.addEventListener('visibilitychange', handleActive);
    window.addEventListener('focus', handleActive);
    window.addEventListener('online', handleActive);

    return () => {
      document.removeEventListener('visibilitychange', handleActive);
      window.removeEventListener('focus', handleActive);
      window.removeEventListener('online', handleActive);
    };
  }, [router]);

  return null;
}

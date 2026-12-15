'use client';

import { useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { getBrowserSupabaseClient } from '@/lib/supabase/browser';
import {
  dispatchSalonRefresh,
  wasRecentLocalMutation,
  type SalonRealtimePayload,
} from '@/lib/realtime/salon-sync';
import { useToast } from '@/components/ui/toaster';

interface SalonRealtimeListenerProps {
  salonId: string;
  portal: 'owner' | 'staff';
  staffId?: string;
}

const REFRESH_THROTTLE_MS = 2000;
const BROADCAST_DEBOUNCE_MS = 250;

function getToastTitle(payload: SalonRealtimePayload): string {
  switch (payload.entity) {
    case 'appointment':
      if (payload.action === 'created') return 'New appointment booked';
      if (payload.action === 'status_changed') return 'Appointment status updated';
      return 'Appointment updated';
    case 'settings':
      return 'Salon settings updated';
    case 'service':
      return 'Service menu updated';
    case 'staff':
      return 'Staff list updated';
    case 'customer':
      return 'Client record updated';
  }
}

/**
 * Subscribes Owner and Staff portals to `salon:${salonId}` Broadcast events.
 *
 * Free-Plan resource safeguards:
 * - Connects only while the tab is visible (`document.visibilityState === 'visible'`) and online.
 * - Immediately disconnects when hidden (`visibilitychange` / `pagehide`) to preserve the 200-connection limit.
 * - Reconnects and performs a throttled `router.refresh()` when returning to the foreground.
 */
export function SalonRealtimeListener({
  salonId,
  portal,
  staffId,
}: SalonRealtimeListenerProps) {
  const router = useRouter();
  const { toast } = useToast();

  const channelRef = useRef<RealtimeChannel | null>(null);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingPayloadRef = useRef<SalonRealtimePayload | null>(null);
  const lastRefreshAtRef = useRef<number>(0);

  useEffect(() => {
    let supabase: ReturnType<typeof getBrowserSupabaseClient> | null = null;
    try {
      supabase = getBrowserSupabaseClient();
    } catch (err) {
      console.warn('[SalonRealtimeListener] Supabase client unavailable:', err);
      return;
    }
    lastRefreshAtRef.current = Date.now();

    function triggerRefresh(payload?: SalonRealtimePayload) {
      lastRefreshAtRef.current = Date.now();
      router.refresh();
      dispatchSalonRefresh(payload);
    }

    function scheduleBroadcastRefresh(payload: SalonRealtimePayload) {
      pendingPayloadRef.current = payload;
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
      debounceTimerRef.current = setTimeout(() => {
        const latest = pendingPayloadRef.current ?? payload;
        pendingPayloadRef.current = null;
        debounceTimerRef.current = null;

        triggerRefresh(latest);

        const isSelfEcho =
          latest.actor === portal && wasRecentLocalMutation(latest.entity);
        if (!isSelfEcho) {
          toast.info(getToastTitle(latest));
        }
      }, BROADCAST_DEBOUNCE_MS);
    }

    function disconnectChannel() {
      const current = channelRef.current;
      if (!current || !supabase) return;
      channelRef.current = null;
      void supabase.removeChannel(current).catch(() => {});
    }

    function connectChannel() {
      if (!supabase || channelRef.current) return;
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return;

      try {
        const channel = supabase
          .channel(`salon:${salonId}`)
          .on('broadcast', { event: 'salon-update' }, ({ payload }) => {
            const event = payload as SalonRealtimePayload | undefined;
            if (!event?.entity) return;

            // Staff portal only needs refreshes for salon-wide changes or their own appointments
            if (
              portal === 'staff' &&
              event.entity === 'appointment' &&
              event.staffId &&
              staffId &&
              event.staffId !== staffId
            ) {
              return;
            }

            scheduleBroadcastRefresh(event);
          })
          .subscribe();

        channelRef.current = channel;
      } catch (err) {
        console.warn('[SalonRealtimeListener] Failed to subscribe:', err);
      }
    }

    function handleReturnToForeground() {
      if (document.visibilityState === 'hidden') {
        disconnectChannel();
        return;
      }

      connectChannel();
      if (Date.now() - lastRefreshAtRef.current >= REFRESH_THROTTLE_MS) {
        triggerRefresh();
      }
    }

    function handleOffline() {
      disconnectChannel();
    }

    connectChannel();
    document.addEventListener('visibilitychange', handleReturnToForeground);
    window.addEventListener('focus', handleReturnToForeground);
    window.addEventListener('online', handleReturnToForeground);
    window.addEventListener('offline', handleOffline);
    window.addEventListener('pagehide', disconnectChannel);

    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
      document.removeEventListener('visibilitychange', handleReturnToForeground);
      window.removeEventListener('focus', handleReturnToForeground);
      window.removeEventListener('online', handleReturnToForeground);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('pagehide', disconnectChannel);
      disconnectChannel();
    };
  }, [salonId, portal, staffId, router, toast]);

  return null;
}

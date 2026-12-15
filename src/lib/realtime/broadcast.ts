import 'server-only';
import { createServiceSupabaseClient } from '@/lib/supabase/service';
import type { SalonRealtimePayload } from './salon-sync';

/**
 * Broadcasts a lightweight, PII-free invalidation event to open portal tabs
 * subscribed to `salon:${salonId}` via Supabase Realtime HTTP Broadcast.
 *
 * Uses `httpSend()` so serverless Server Actions never open a WebSocket, and
 * catches errors gracefully so transient Realtime failures never break writes.
 */
export async function broadcastSalonEvent(
  salonId: string,
  event: Omit<SalonRealtimePayload, 'ts'>
): Promise<void> {
  const supabase = createServiceSupabaseClient();
  const channel = supabase.channel(`salon:${salonId}`);

  try {
    const result = await channel.httpSend('salon-update', {
      ...event,
      ts: Date.now(),
    });
    if (!result.success) {
      console.warn('[broadcastSalonEvent] httpSend non-success:', result.status, result.error);
    }
  } catch (err) {
    console.error('[broadcastSalonEvent] Failed to broadcast event:', err);
  } finally {
    await supabase.removeChannel(channel).catch(() => {});
  }
}

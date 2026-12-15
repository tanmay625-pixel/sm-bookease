import 'server-only';
import { after } from 'next/server';
import { createServiceSupabaseClient } from '@/lib/supabase/service';
import { revalidateSalonRoutes } from '@/lib/revalidation';
import { broadcastSalonEvent } from '@/lib/realtime/broadcast';
import type {
  SalonSyncAction,
  SalonSyncActor,
  SalonSyncEntity,
} from '@/lib/realtime/salon-sync';

/**
 * Resolves a salon's URL slug from its primary key so tenant-scoped path
 * revalidation works even when actions only receive `salonId`.
 */
export async function resolveSalonSlug(salonId: string): Promise<string | null> {
  const supabase = createServiceSupabaseClient();
  const { data } = await supabase
    .from('salons')
    .select('slug')
    .eq('id', salonId)
    .maybeSingle();
  return (data as { slug: string } | null)?.slug ?? null;
}

/**
 * Performs synchronous Next.js route revalidation for the caller and queues
 * an out-of-band Supabase Realtime Broadcast ping inside `after()`.
 */
export async function notifySalonMutation(params: {
  salonId: string;
  salonSlug?: string | null;
  entity: SalonSyncEntity;
  action: SalonSyncAction;
  actor: SalonSyncActor;
  staffId?: string | null;
  clientId?: string | null;
}): Promise<void> {
  const slug = params.salonSlug ?? (await resolveSalonSlug(params.salonId));
  if (slug) {
    revalidateSalonRoutes(slug, params.entity, { clientId: params.clientId });
  }

  after(() =>
    broadcastSalonEvent(params.salonId, {
      entity: params.entity,
      action: params.action,
      actor: params.actor,
      staffId: params.staffId ?? null,
      clientId: params.clientId ?? null,
    })
  );
}

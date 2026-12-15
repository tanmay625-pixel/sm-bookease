import 'server-only';
import { revalidatePath } from 'next/cache';
import type { SalonSyncEntity } from '@/lib/realtime/salon-sync';

type RevalidationOptions = {
  clientId?: string | null;
};

/**
 * Invalidates Next.js server caches for all tenant-scoped routes affected by
 * a mutation across Owner, Staff, and Customer portals.
 *
 * Uses literal tenant URLs (`/${slug}/...`) instead of route patterns so:
 * - Route groups like `(owner)`, `(customer)`, and `(portal)` match cleanly.
 * - Only the mutated salon tenant is invalidated.
 */
export function revalidateSalonRoutes(
  salonSlug: string,
  entity: SalonSyncEntity,
  options?: RevalidationOptions
): void {
  if (!salonSlug) return;

  switch (entity) {
    case 'appointment': {
      revalidatePath(`/${salonSlug}/dashboard`);
      revalidatePath(`/${salonSlug}/appointments`);
      revalidatePath(`/${salonSlug}/calendar`);
      revalidatePath(`/${salonSlug}/clients`);
      revalidatePath(`/${salonSlug}/staff/dashboard`);
      revalidatePath(`/${salonSlug}/staff/appointments`);
      revalidatePath(`/${salonSlug}/staff/calendar`);
      revalidatePath(`/${salonSlug}/staff/clients`);
      revalidatePath(`/${salonSlug}/history`);
      if (options?.clientId) {
        revalidatePath(`/${salonSlug}/clients/${options.clientId}`);
        revalidatePath(`/${salonSlug}/staff/clients/${options.clientId}`);
      }
      break;
    }
    case 'settings': {
      // Layout invalidation covers Owner sidebar salon name, Staff portal schedule,
      // and Customer booking pages under `/${salonSlug}`.
      revalidatePath(`/${salonSlug}`, 'layout');
      break;
    }
    case 'service': {
      revalidatePath(`/${salonSlug}/settings`);
      revalidatePath(`/${salonSlug}/dashboard`);
      revalidatePath(`/${salonSlug}/appointments`);
      revalidatePath(`/${salonSlug}/calendar`);
      revalidatePath(`/${salonSlug}/book`);
      revalidatePath(`/${salonSlug}/staff/dashboard`);
      revalidatePath(`/${salonSlug}/staff/appointments`);
      revalidatePath(`/${salonSlug}/staff/calendar`);
      break;
    }
    case 'staff': {
      revalidatePath(`/${salonSlug}/settings`);
      revalidatePath(`/${salonSlug}/dashboard`);
      revalidatePath(`/${salonSlug}/appointments`);
      revalidatePath(`/${salonSlug}/calendar`);
      revalidatePath(`/${salonSlug}/book`);
      revalidatePath(`/${salonSlug}/staff`, 'layout');
      break;
    }
    case 'customer': {
      revalidatePath(`/${salonSlug}/clients`);
      revalidatePath(`/${salonSlug}/staff/clients`);
      if (options?.clientId) {
        revalidatePath(`/${salonSlug}/clients/${options.clientId}`);
        revalidatePath(`/${salonSlug}/staff/clients/${options.clientId}`);
      }
      break;
    }
  }
}

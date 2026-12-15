export type SalonSyncEntity = 'appointment' | 'settings' | 'service' | 'staff' | 'customer';
export type SalonSyncAction = 'created' | 'updated' | 'deleted' | 'status_changed';
export type SalonSyncActor = 'owner' | 'staff' | 'customer';

export type SalonRealtimePayload = {
  entity: SalonSyncEntity;
  action: SalonSyncAction;
  actor: SalonSyncActor;
  staffId?: string | null;
  clientId?: string | null;
  ts: number;
};

export const SALON_REFRESH_EVENT = 'bookmi:salon-refresh';

const LOCAL_MUTATION_SUPPRESS_MS = 3000;
const recentLocalMutations = new Map<SalonSyncEntity, number>();

/**
 * Marks that this browser tab just initiated a mutation for an entity so
 * incoming Realtime Broadcast echoes do not trigger a redundant toast banner.
 */
export function markLocalMutation(entity: SalonSyncEntity): void {
  recentLocalMutations.set(entity, Date.now());
}

/**
 * Returns true if this tab recently triggered a mutation for the given entity.
 */
export function wasRecentLocalMutation(entity: SalonSyncEntity): boolean {
  const ts = recentLocalMutations.get(entity);
  if (!ts) return false;
  return Date.now() - ts < LOCAL_MUTATION_SUPPRESS_MS;
}

/**
 * Dispatches a browser-wide refresh event for client components (e.g. WeekView,
 * BookingFlow slot checks) that hold derived or paged data outside RSC props.
 */
export function dispatchSalonRefresh(detail?: Partial<SalonRealtimePayload>): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(SALON_REFRESH_EVENT, { detail }));
}

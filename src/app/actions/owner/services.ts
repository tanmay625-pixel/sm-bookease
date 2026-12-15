'use server';

import { redirect } from 'next/navigation';
import { getCachedAuth } from '@/lib/supabase/cached';
import { createClerkSupabaseClient } from '@/lib/supabase/server';
import { notifySalonMutation } from '@/lib/realtime/notify';
import type { Database } from '@/lib/supabase/types';

type ServiceRow = Database['public']['Tables']['services']['Row'];
type ServiceInsert = Omit<Database['public']['Tables']['services']['Insert'], 'salon_id'>;

async function requireAuth() {
  const { userId } = await getCachedAuth();
  if (!userId) redirect('/sign-in');
  return userId;
}

export async function listServices(salonId: string): Promise<ServiceRow[]> {
  await requireAuth();
  const supabase = createClerkSupabaseClient();

  const { data: servicesData, error } = await supabase
    .from('services')
    .select('*')
    .eq('salon_id', salonId)
    .order('created_at', { ascending: true });

  if (error) throw new Error(`Failed to list services: ${error.message}`);
  return (servicesData ?? []) as ServiceRow[];
}

export async function createService(
  salonId: string,
  data: ServiceInsert
): Promise<ServiceRow> {
  await requireAuth();
  const supabase = createClerkSupabaseClient();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: createdData, error } = await (supabase as any)
    .from('services')
    .insert({ ...data, salon_id: salonId })
    .select()
    .single() as { data: ServiceRow | null; error: { message: string } | null };
  const created = createdData;

  if (error || !created) {
    throw new Error(`Failed to create service: ${error?.message ?? 'unknown'}`);
  }

  await notifySalonMutation({
    salonId,
    entity: 'service',
    action: 'created',
    actor: 'owner',
  });
  return created;
}

export async function updateService(
  serviceId: string,
  data: Partial<ServiceInsert>
): Promise<void> {
  await requireAuth();
  const supabase = createClerkSupabaseClient();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: updated, error } = await (supabase as any)
    .from('services')
    .update(data)
    .eq('id', serviceId)
    .select('salon_id')
    .maybeSingle() as { data: { salon_id: string } | null; error: { message: string } | null };

  if (error) throw new Error(`Failed to update service: ${error.message}`);
  if (updated?.salon_id) {
    await notifySalonMutation({
      salonId: updated.salon_id,
      entity: 'service',
      action: 'updated',
      actor: 'owner',
    });
  }
}

export async function deleteService(serviceId: string): Promise<void> {
  await requireAuth();
  const supabase = createClerkSupabaseClient();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: deleted, error } = await (supabase as any)
    .from('services')
    .delete()
    .eq('id', serviceId)
    .select('salon_id')
    .maybeSingle() as { data: { salon_id: string } | null; error: { message: string } | null };

  if (error) throw new Error(`Failed to delete service: ${error.message}`);
  if (deleted?.salon_id) {
    await notifySalonMutation({
      salonId: deleted.salon_id,
      entity: 'service',
      action: 'deleted',
      actor: 'owner',
    });
  }
}

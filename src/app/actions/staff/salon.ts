'use server';

import { redirect } from 'next/navigation';
import { requireStaffSession } from '@/lib/staff-session';
import { createServiceSupabaseClient } from '@/lib/supabase/service';
import type { SalonRow, ServiceRow, StaffRow } from '@/lib/supabase/types';

/**
 * Fetches salon profile, active services, and staff list for an authenticated
 * staff portal session without requiring a Clerk owner cookie.
 */
export async function getStaffSalonMeta(slug: string): Promise<{
  session: Awaited<ReturnType<typeof requireStaffSession>>;
  salon: SalonRow;
  services: ServiceRow[];
  staff: StaffRow[];
}> {
  const session = await requireStaffSession(slug);
  const supabase = createServiceSupabaseClient();

  const [salonRes, servicesRes, staffRes] = await Promise.all([
    supabase.from('salons').select('*').eq('id', session.salonId).single(),
    supabase
      .from('services')
      .select('*')
      .eq('salon_id', session.salonId)
      .order('created_at', { ascending: true }),
    supabase
      .from('staff')
      .select('*')
      .eq('salon_id', session.salonId)
      .order('created_at', { ascending: true }),
  ]);

  const salon = salonRes.data as SalonRow | null;
  if (!salon) {
    redirect(`/${slug}/staff/login`);
  }

  return {
    session,
    salon,
    services: (servicesRes.data ?? []) as ServiceRow[],
    staff: (staffRes.data ?? []) as StaffRow[],
  };
}

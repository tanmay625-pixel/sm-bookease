'use server';

import { redirect } from 'next/navigation';
import { getCachedAuth, getCachedOwnerSalon } from '@/lib/supabase/cached';
import { createClerkSupabaseClient } from '@/lib/supabase/server';
import { generateSlug } from '@/lib/slug';
import { notifySalonMutation } from '@/lib/realtime/notify';
import type { SalonRow } from '@/lib/supabase/types';

// ─────────────────────────────────────────────
// createSalon
// Called once during owner onboarding.
// ─────────────────────────────────────────────

export async function createSalon(name: string): Promise<{ slug: string }> {
  const { userId } = await getCachedAuth();
  if (!userId) redirect('/sign-in');

  const slug = await generateSlug(name);
  const supabase = createClerkSupabaseClient();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: salonData, error } = await (supabase as any)
    .from('salons')
    .insert({ owner_clerk_id: userId, name, slug })
    .select('slug')
    .single() as { data: { slug: string } | null; error: { message: string } | null };
  const data = salonData;

  if (error || !data) {
    throw new Error(`Failed to create salon: ${error?.message ?? 'unknown error'}`);
  }

  return { slug: data.slug };
}

// ─────────────────────────────────────────────
// updateSalonSettings
// ─────────────────────────────────────────────

type SalonSettings = {
  name?: string;
  workingHours?: { start: string; end: string };
  workingDays?: string[];
  timeFormat?: '12h' | '24h';
};

export async function updateSalonSettings(
  salonId: string,
  settings: SalonSettings
): Promise<void> {
  const { userId } = await getCachedAuth();
  if (!userId) redirect('/sign-in');

  const supabase = createClerkSupabaseClient();

  const update: Record<string, unknown> = {};
  if (settings.name !== undefined) update.name = settings.name;
  if (settings.workingHours !== undefined) update.working_hours = settings.workingHours;
  if (settings.workingDays !== undefined) update.working_days = settings.workingDays;
  if (settings.timeFormat !== undefined) update.time_format = settings.timeFormat;

  // RLS ensures only the owner of this salon can update it
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: updatedSalon, error } = await (supabase as any)
    .from('salons')
    .update(update)
    .eq('id', salonId)
    .select('slug')
    .maybeSingle() as { data: { slug: string } | null; error: { message: string } | null };

  if (error) {
    throw new Error(`Failed to update salon settings: ${error.message}`);
  }

  await notifySalonMutation({
    salonId,
    salonSlug: updatedSalon?.slug,
    entity: 'settings',
    action: 'updated',
    actor: 'owner',
  });
}

// ─────────────────────────────────────────────
// getSalonBySlug — owner context
// ─────────────────────────────────────────────

export async function getSalonBySlug(slug: string) {
  // Use the cached helper — deduplicates auth() + Supabase read within a
  // single RSC render tree (e.g. calendar/page.tsx calling this after the
  // layout already called getCachedOwnerSalon for the auth check).
  const salon = await getCachedOwnerSalon(slug);
  return salon;
}

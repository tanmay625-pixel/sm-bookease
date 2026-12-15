'use client';

import { useOptimistic } from 'react';
import { TokenStubCard, type AppointmentWithRelations } from '@/components/token-stub-card';
import { StaffAppointmentStatusActions } from '@/components/staff/staff-appointment-status-actions';
import type { AppointmentStatus, ServiceRow, StaffRow } from '@/lib/supabase/types';

interface StaffAppointmentCardProps {
  appointment: AppointmentWithRelations;
  slug: string;
  salonId: string;
  staffId: string;
  staff: StaffRow[];
  services: ServiceRow[];
  workingHours: { start: string; end: string };
  timeFormat?: '12h' | '24h';
  compact?: boolean;
}

/**
 * Coordinates optimistic appointment status updates between TokenStubCard and
 * StaffAppointmentStatusActions so Confirm/Cancel clicks reflect immediately.
 */
export function StaffAppointmentCard({
  appointment,
  slug,
  salonId,
  staffId,
  staff,
  services,
  workingHours,
  timeFormat = '12h',
  compact = true,
}: StaffAppointmentCardProps) {
  const [optimisticStatus, setOptimisticStatus] = useOptimistic<
    AppointmentStatus,
    AppointmentStatus
  >(appointment.status, (_, nextStatus) => nextStatus);

  const optimisticAppointment: AppointmentWithRelations =
    optimisticStatus === appointment.status
      ? appointment
      : { ...appointment, status: optimisticStatus };

  return (
    <TokenStubCard
      appointment={optimisticAppointment}
      compact={compact}
      actions={
        <StaffAppointmentStatusActions
          appointment={optimisticAppointment}
          slug={slug}
          salonId={salonId}
          staffId={staffId}
          staff={staff}
          services={services}
          workingHours={workingHours}
          timeFormat={timeFormat}
          onOptimisticStatusChange={setOptimisticStatus}
        />
      }
    />
  );
}

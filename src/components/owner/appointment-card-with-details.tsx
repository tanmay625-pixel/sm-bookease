'use client';

import { useOptimistic, useState } from 'react';
import { TokenStubCard } from '@/components/token-stub-card';
import { AppointmentDetailsModal } from '@/components/owner/appointment-details-modal';
import { AppointmentStatusActions } from '@/components/owner/appointment-status-actions';
import type { AppointmentWithRelations } from '@/components/token-stub-card';
import type { AppointmentStatus, StaffRow, ServiceRow } from '@/lib/supabase/types';

interface AppointmentCardWithDetailsProps {
  appointment: AppointmentWithRelations;
  /** Extra content rendered at the bottom of the card (e.g. status action buttons) */
  actions?: React.ReactNode;
  /** When true, renders built-in status actions coordinated with optimistic card state */
  showStatusActions?: boolean;
  compact?: boolean;
  className?: string;
  /** Props below are forwarded to AppointmentDetailsModal for edit support */
  salonId?: string;
  salonSlug?: string;
  staff?: StaffRow[];
  services?: ServiceRow[];
  workingHours?: { start: string; end: string };
  onSuccess?: () => void;
  timeFormat?: '12h' | '24h';
}

/**
 * AppointmentCardWithDetails
 *
 * Wraps TokenStubCard with a click handler that opens the AppointmentDetailsModal
 * and coordinates React 19 `useOptimistic` status updates across the card and buttons.
 */
export function AppointmentCardWithDetails({
  appointment,
  actions,
  showStatusActions = false,
  compact,
  className,
  salonId,
  salonSlug,
  staff,
  services,
  workingHours,
  onSuccess,
  timeFormat = '12h',
}: AppointmentCardWithDetailsProps) {
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [optimisticStatus, setOptimisticStatus] = useOptimistic<
    AppointmentStatus,
    AppointmentStatus
  >(appointment.status, (_, nextStatus) => nextStatus);

  const optimisticAppointment: AppointmentWithRelations =
    optimisticStatus === appointment.status
      ? appointment
      : { ...appointment, status: optimisticStatus };

  const resolvedActions =
    actions ??
    (showStatusActions &&
    optimisticAppointment.status !== 'cancelled' &&
    salonId &&
    salonSlug &&
    staff &&
    services &&
    workingHours ? (
      <AppointmentStatusActions
        appointment={optimisticAppointment}
        slug={salonSlug}
        salonId={salonId}
        staff={staff}
        services={services}
        workingHours={workingHours}
        timeFormat={timeFormat}
        onOptimisticStatusChange={setOptimisticStatus}
      />
    ) : undefined);

  return (
    <>
      <div
        className="cursor-pointer"
        onClick={() => setDetailsOpen(true)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            setDetailsOpen(true);
          }
        }}
      >
        <TokenStubCard
          appointment={optimisticAppointment}
          actions={resolvedActions}
          compact={compact}
          className={className}
        />
      </div>

      <AppointmentDetailsModal
        appointment={optimisticAppointment}
        open={detailsOpen}
        onOpenChange={setDetailsOpen}
        salonId={salonId}
        salonSlug={salonSlug}
        staff={staff}
        services={services}
        workingHours={workingHours}
        onSuccess={onSuccess}
        timeFormat={timeFormat}
      />
    </>
  );
}

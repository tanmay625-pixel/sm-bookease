'use client';

import { useState, useTransition } from 'react';
import dynamic from 'next/dynamic';
import { Button } from '@/components/ui/button';
import { updateAppointmentStatus } from '@/app/actions/owner/appointments';
import { markLocalMutation } from '@/lib/realtime/salon-sync';
import { useToast } from '@/components/ui/toaster';
import type { AppointmentStatus, StaffRow, ServiceRow } from '@/lib/supabase/types';
import type { AppointmentWithRelations } from '@/components/token-stub-card';
import { CheckCircle, XCircle, Pencil } from 'lucide-react';

const NewAppointmentModal = dynamic(
  () => import('@/components/owner/new-appointment-modal').then((m) => m.NewAppointmentModal),
  { ssr: false }
);

interface AppointmentStatusActionsProps {
  appointment: AppointmentWithRelations;
  slug: string;
  salonId: string;
  staff: StaffRow[];
  services: ServiceRow[];
  workingHours: { start: string; end: string };
  timeFormat?: '12h' | '24h';
  onOptimisticStatusChange?: (nextStatus: AppointmentStatus) => void;
}

export function AppointmentStatusActions({
  appointment,
  slug,
  salonId,
  staff,
  services,
  workingHours,
  timeFormat = '12h',
  onOptimisticStatusChange,
}: AppointmentStatusActionsProps) {
  const { toast } = useToast();
  const [isPending, startTransition] = useTransition();
  const [editOpen, setEditOpen] = useState(false);

  if (appointment.status === 'cancelled') return null;

  const isPast = new Date(appointment.slot_start).getTime() <= Date.now();

  function handleStatusUpdate(nextStatus: 'confirmed' | 'cancelled') {
    markLocalMutation('appointment');
    startTransition(async () => {
      onOptimisticStatusChange?.(nextStatus);
      try {
        await updateAppointmentStatus(appointment.id, nextStatus);
        toast.success(
          nextStatus === 'confirmed' ? 'Appointment confirmed' : 'Appointment cancelled'
        );
      } catch (err) {
        toast.error(
          'Failed to update status',
          err instanceof Error ? err.message : 'Please try again.'
        );
      }
    });
  }

  return (
    <>
      <div
        className="flex flex-wrap items-center gap-1.5"
        onClick={(e) => e.stopPropagation()} // prevent bubbling to card click
      >
        {appointment.status === 'pending' && (
          <Button
            size="sm"
            variant="default"
            onClick={(e) => { e.stopPropagation(); handleStatusUpdate('confirmed'); }}
            disabled={isPending}
            className="h-7 gap-1 text-xs"
          >
            <CheckCircle className="size-3" />
            Confirm
          </Button>
        )}

        {!isPast && (
          <Button
            size="sm"
            variant="outline"
            onClick={(e) => { e.stopPropagation(); setEditOpen(true); }}
            disabled={isPending}
            className="h-7 gap-1 text-xs"
          >
            <Pencil className="size-3" />
            Edit
          </Button>
        )}

        {!isPast && (
          <Button
            size="sm"
            variant="ghost"
            onClick={(e) => { e.stopPropagation(); handleStatusUpdate('cancelled'); }}
            disabled={isPending}
            className="h-7 gap-1 text-xs text-destructive hover:bg-destructive/10 hover:text-destructive"
          >
            <XCircle className="size-3" />
            Cancel
          </Button>
        )}
      </div>

      <NewAppointmentModal
        open={editOpen}
        onOpenChange={setEditOpen}
        salonId={salonId}
        salonSlug={slug}
        staff={staff}
        services={services}
        workingHours={workingHours}
        appointment={appointment}
        timeFormat={timeFormat}
      />
    </>
  );
}

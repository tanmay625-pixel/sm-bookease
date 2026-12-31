import 'server-only';
import { createServiceSupabaseClient } from '@/lib/supabase/service';
import { sendWhatsAppMessage } from '@/lib/whatsapp';
import type { ReminderStatus } from '@/lib/supabase/types';

export type AppointmentNotificationKind =
  | 'booking_received'
  | 'appointment_confirmed'
  | 'reminder_15m'
  | 'thank_you';

type ReminderStatePatch = {
  reminder_15m_status: ReminderStatus;
  reminder_15m_sent_at: string | null;
  thankyou_status: ReminderStatus;
  thankyou_sent_at: string | null;
};

type AppointmentNotificationRow = {
  id: string;
  salon_id: string;
  slot_start: string;
  slot_end: string;
  status: 'pending' | 'confirmed' | 'cancelled';
  customers: { name: string | null; phone: string } | null;
  salons: { name: string; slug: string; time_format: '12h' | '24h' | null } | null;
  services: { name: string } | null;
  appointment_services: { services: { name: string } | null }[] | null;
};

const APPOINTMENT_SELECT =
  'id, salon_id, slot_start, slot_end, status, customers(name, phone), salons(name, slug, time_format), services(name), appointment_services(services(name))';

const FIFTEEN_MIN_SKIP_LEAD_MS = 20 * 60_000;
const FIFTEEN_MIN_WINDOW_MAX_MS = 15 * 60_000;
const THANK_YOU_WINDOW_MAX_AGE_MS = 2 * 60 * 60_000;
const CRON_BATCH_LIMIT = 25;

function getTemplateNames() {
  return {
    bookingReceived: process.env.WHATSAPP_TEMPLATE_BOOKING_RECEIVED || 'booking_received',
    appointmentConfirmed:
      process.env.WHATSAPP_TEMPLATE_APPOINTMENT_CONFIRMED || 'appointment_confirmed',
    appointmentReminder:
      process.env.WHATSAPP_TEMPLATE_APPOINTMENT_REMINDER || 'appointment_reminder',
    appointmentThankYou:
      process.env.WHATSAPP_TEMPLATE_APPOINTMENT_THANK_YOU || 'appointment_completed',
  };
}

function getCustomerDisplayName(
  customer: { name: string | null; phone: string } | null
): string {
  const raw = customer?.name?.trim();
  if (!raw) return 'there';
  const rawDigits = raw.replace(/\D/g, '');
  const phoneDigits = (customer?.phone ?? '').replace(/\D/g, '');
  if (rawDigits && phoneDigits && rawDigits.slice(-10) === phoneDigits.slice(-10)) {
    return 'there';
  }
  return raw;
}

function getServiceNamesSummary(appt: AppointmentNotificationRow): string {
  const multi = appt.appointment_services
    ?.map((entry) => entry.services?.name)
    .filter((name): name is string => Boolean(name));
  if (multi && multi.length > 0) {
    return multi.join(' + ');
  }
  return appt.services?.name ?? 'Appointment';
}

function formatSlotTimeOnly(
  slotStartIso: string,
  timeFormat: '12h' | '24h' | null | undefined
): string {
  return new Date(slotStartIso).toLocaleTimeString('en-IN', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    hour12: timeFormat !== '24h',
  });
}

function formatSlotDateTime(
  slotStartIso: string,
  timeFormat: '12h' | '24h' | null | undefined
): string {
  const datePart = new Date(slotStartIso).toLocaleDateString('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: 'numeric',
    month: 'short',
  });
  return `${datePart}, ${formatSlotTimeOnly(slotStartIso, timeFormat)}`;
}

async function dispatchForRow(
  appt: AppointmentNotificationRow,
  kind: AppointmentNotificationKind
): Promise<{ success: boolean; error?: string }> {
  if (!appt.customers?.phone) {
    return { success: false, error: 'Customer phone missing' };
  }

  const templates = getTemplateNames();
  const customerName = getCustomerDisplayName(appt.customers);
  const salonName = appt.salons?.name ?? 'Salon';
  const serviceName = getServiceNamesSummary(appt);
  const timeFormat = appt.salons?.time_format;

  switch (kind) {
    case 'booking_received': {
      return sendWhatsAppMessage(
        appt.customers.phone,
        templates.bookingReceived,
        'en',
        [customerName, salonName, serviceName, formatSlotDateTime(appt.slot_start, timeFormat)],
        appt.salon_id
      );
    }
    case 'appointment_confirmed': {
      return sendWhatsAppMessage(
        appt.customers.phone,
        templates.appointmentConfirmed,
        'en',
        [customerName, salonName, serviceName, formatSlotDateTime(appt.slot_start, timeFormat)],
        appt.salon_id
      );
    }
    case 'reminder_15m': {
      return sendWhatsAppMessage(
        appt.customers.phone,
        templates.appointmentReminder,
        'en',
        [
          customerName,
          salonName,
          serviceName,
          '15 minutes',
          formatSlotTimeOnly(appt.slot_start, timeFormat),
        ],
        appt.salon_id
      );
    }
    case 'thank_you': {
      const salonSlug = appt.salons?.slug?.trim().replace(/^\/+/, '');
      if (!salonSlug) {
        return { success: false, error: 'Salon slug missing' };
      }

      const bookingSuffix = `${salonSlug}/book`;
      return sendWhatsAppMessage(
        appt.customers.phone,
        templates.appointmentThankYou,
        'en',
        [customerName, salonName, serviceName, bookingSuffix],
        appt.salon_id,
        {
          components: [
            {
              type: 'body',
              parameters: [
                { type: 'text', text: customerName },
                { type: 'text', text: salonName },
                { type: 'text', text: serviceName },
              ],
            },
            {
              type: 'button',
              sub_type: 'url',
              index: '0',
              parameters: [{ type: 'text', text: bookingSuffix }],
            },
          ],
        }
      );
    }
  }
}

/**
 * Computes initial 15-minute reminder state when slotStart is set or changed.
 * Short-notice bookings skip the 15-minute window if it has already passed.
 */
export function computeInitialReminder15mState(
  slotStart: Date | string
): Pick<ReminderStatePatch, 'reminder_15m_status' | 'reminder_15m_sent_at'> {
  const leadMs = new Date(slotStart).getTime() - Date.now();
  return {
    reminder_15m_status: leadMs <= FIFTEEN_MIN_SKIP_LEAD_MS ? 'skipped' : 'pending',
    reminder_15m_sent_at: null,
  };
}

/**
 * Computes initial post-visit thank-you state when slotEnd is set or changed.
 */
export function computeInitialThankYouState(
  slotEnd: Date | string
): Pick<ReminderStatePatch, 'thankyou_status' | 'thankyou_sent_at'> {
  const endMs = new Date(slotEnd).getTime();
  return {
    thankyou_status: endMs <= Date.now() ? 'skipped' : 'pending',
    thankyou_sent_at: null,
  };
}

/**
 * Computes initial reminder & thank-you states when an appointment is created.
 */
export function computeInitialReminderStates(
  slotStart: Date | string,
  slotEnd: Date | string
): ReminderStatePatch {
  return {
    ...computeInitialReminder15mState(slotStart),
    ...computeInitialThankYouState(slotEnd),
  };
}

/**
 * Marks any pending reminders or thank-you messages on an appointment as skipped
 * (e.g. on cancellation).
 */
export async function skipPendingReminders(appointmentId: string): Promise<void> {
  const supabase = createServiceSupabaseClient();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const db = supabase as any;

  await Promise.all([
    db
      .from('appointments')
      .update({ reminder_15m_status: 'skipped' })
      .eq('id', appointmentId)
      .eq('reminder_15m_status', 'pending'),
    db
      .from('appointments')
      .update({ thankyou_status: 'skipped' })
      .eq('id', appointmentId)
      .eq('thankyou_status', 'pending'),
  ]);
}

/**
 * Loads an appointment with customer, salon, and service relations and sends
 * an immediate booking or confirmation WhatsApp message.
 */
export async function sendAppointmentWhatsAppNotification(
  appointmentId: string,
  kind: 'booking_received' | 'appointment_confirmed'
): Promise<void> {
  const supabase = createServiceSupabaseClient();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (supabase as any)
    .from('appointments')
    .select(APPOINTMENT_SELECT)
    .eq('id', appointmentId)
    .maybeSingle();

  if (error || !data) {
    console.error(`[sendAppointmentWhatsAppNotification] Failed to load appointment ${appointmentId}:`, error?.message);
    return;
  }

  const appt = data as AppointmentNotificationRow;
  if (appt.status === 'cancelled') return;

  const result = await dispatchForRow(appt, kind);
  if (!result.success) {
    console.warn(`[sendAppointmentWhatsAppNotification] ${kind} failed for ${appointmentId}: ${result.error}`);
  }
}

async function processWindow(params: {
  windowKind: 'reminder_15m' | 'thank_you';
  timeColumn: 'slot_start' | 'slot_end';
  statusColumn: 'reminder_15m_status' | 'thankyou_status';
  sentAtColumn: 'reminder_15m_sent_at' | 'thankyou_sent_at';
  minIso: string;
  maxIso: string;
}): Promise<{ claimed: number; sent: number; failed: number }> {
  const supabase = createServiceSupabaseClient();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const db = supabase as any;

  const { data: candidates, error: selectError } = await db
    .from('appointments')
    .select('id')
    .in('status', ['pending', 'confirmed'])
    .eq(params.statusColumn, 'pending')
    .gt(params.timeColumn, params.minIso)
    .lte(params.timeColumn, params.maxIso)
    .order(params.timeColumn, { ascending: true })
    .limit(CRON_BATCH_LIMIT);

  if (selectError) {
    throw new Error(
      `[processDueAppointmentReminders] Candidate query failed (${params.windowKind}): ${selectError.message}`
    );
  }
  if (!candidates?.length) {
    return { claimed: 0, sent: 0, failed: 0 };
  }

  const candidateIds = (candidates as { id: string }[]).map((c) => c.id);

  // Atomically claim rows so concurrent cron executions cannot double-send
  const { data: claimedRows, error: claimError } = await db
    .from('appointments')
    .update({ [params.statusColumn]: 'processing' })
    .in('id', candidateIds)
    .in('status', ['pending', 'confirmed'])
    .eq(params.statusColumn, 'pending')
    .select(APPOINTMENT_SELECT);

  if (claimError) {
    throw new Error(
      `[processDueAppointmentReminders] Atomic claim failed (${params.windowKind}): ${claimError.message}`
    );
  }
  if (!claimedRows?.length) {
    return { claimed: 0, sent: 0, failed: 0 };
  }

  const rows = claimedRows as AppointmentNotificationRow[];
  let sent = 0;
  let failed = 0;

  await Promise.allSettled(
    rows.map(async (appt) => {
      try {
        const res = await dispatchForRow(appt, params.windowKind);
        if (res.success) {
          sent += 1;
          await db
            .from('appointments')
            .update({
              [params.statusColumn]: 'sent',
              [params.sentAtColumn]: new Date().toISOString(),
            })
            .eq('id', appt.id);
        } else {
          failed += 1;
          await db
            .from('appointments')
            .update({ [params.statusColumn]: 'failed' })
            .eq('id', appt.id);
        }
      } catch (err) {
        failed += 1;
        console.error(`[processDueAppointmentReminders] Unexpected error for ${appt.id}:`, err);
        await db
          .from('appointments')
          .update({ [params.statusColumn]: 'failed' })
          .eq('id', appt.id);
      }
    })
  );

  return { claimed: rows.length, sent, failed };
}

/**
 * Sweeps overdue pending notifications to 'skipped', then atomically claims and
 * delivers due 15-minute reminders and post-visit thank-you WhatsApp messages.
 */
export async function processDueAppointmentReminders(): Promise<{
  reminder15m: { claimed: number; sent: number; failed: number };
  thankYou: { claimed: number; sent: number; failed: number };
}> {
  const supabase = createServiceSupabaseClient();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const db = supabase as any;
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const max15mIso = new Date(nowMs + FIFTEEN_MIN_WINDOW_MAX_MS).toISOString();
  const minThankYouIso = new Date(nowMs - THANK_YOU_WINDOW_MAX_AGE_MS).toISOString();

  // Expire missed pending windows cleanly so old rows never accumulate
  const [expire15mRes, expireThankYouRes] = await Promise.all([
    db
      .from('appointments')
      .update({ reminder_15m_status: 'skipped' })
      .in('status', ['pending', 'confirmed'])
      .eq('reminder_15m_status', 'pending')
      .lte('slot_start', nowIso),
    db
      .from('appointments')
      .update({ thankyou_status: 'skipped' })
      .in('status', ['pending', 'confirmed'])
      .eq('thankyou_status', 'pending')
      .lte('slot_end', minThankYouIso),
  ]);

  if (expire15mRes.error) {
    throw new Error(`[processDueAppointmentReminders] 15m sweep failed: ${expire15mRes.error.message}`);
  }
  if (expireThankYouRes.error) {
    throw new Error(
      `[processDueAppointmentReminders] thank-you sweep failed: ${expireThankYouRes.error.message}`
    );
  }

  const [reminder15m, thankYou] = await Promise.all([
    processWindow({
      windowKind: 'reminder_15m',
      timeColumn: 'slot_start',
      statusColumn: 'reminder_15m_status',
      sentAtColumn: 'reminder_15m_sent_at',
      minIso: nowIso,
      maxIso: max15mIso,
    }),
    processWindow({
      windowKind: 'thank_you',
      timeColumn: 'slot_end',
      statusColumn: 'thankyou_status',
      sentAtColumn: 'thankyou_sent_at',
      minIso: minThankYouIso,
      maxIso: nowIso,
    }),
  ]);

  return { reminder15m, thankYou };
}

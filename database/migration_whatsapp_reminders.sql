-- ============================================================
-- BookMi — WhatsApp Appointment Reminders Migration
-- Run this in the Supabase SQL Editor.
-- ============================================================

-- 1. Add reminder state tracking columns to appointments
ALTER TABLE appointments
  ADD COLUMN IF NOT EXISTS reminder_1h_status text NOT NULL DEFAULT 'pending'
    CHECK (reminder_1h_status IN ('pending', 'processing', 'sent', 'skipped', 'failed')),
  ADD COLUMN IF NOT EXISTS reminder_1h_sent_at timestamptz,
  ADD COLUMN IF NOT EXISTS reminder_15m_status text NOT NULL DEFAULT 'pending'
    CHECK (reminder_15m_status IN ('pending', 'processing', 'sent', 'skipped', 'failed')),
  ADD COLUMN IF NOT EXISTS reminder_15m_sent_at timestamptz;

-- 2. Backfill existing appointments so historical, cancelled, or imminent rows are skipped
UPDATE appointments
SET
  reminder_1h_status = 'skipped',
  reminder_15m_status = 'skipped'
WHERE status = 'cancelled'
   OR slot_start <= now() + interval '20 minutes';

UPDATE appointments
SET reminder_1h_status = 'skipped'
WHERE reminder_1h_status = 'pending'
  AND slot_start <= now() + interval '65 minutes';

-- 3. Partial indexes for fast index-only due-reminder checks
CREATE INDEX IF NOT EXISTS idx_appointments_reminder_1h
  ON appointments (slot_start)
  WHERE status IN ('pending', 'confirmed') AND reminder_1h_status = 'pending';

CREATE INDEX IF NOT EXISTS idx_appointments_reminder_15m
  ON appointments (slot_start)
  WHERE status IN ('pending', 'confirmed') AND reminder_15m_status = 'pending';

-- 4. Enable pg_cron and pg_net (available on Supabase Free Plan)
CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;

-- 5. Schedule 1-minute reminder trigger (ONLY hits Next.js API when due rows exist)
-- IMPORTANT: Replace YOUR_APP_URL (e.g. https://bookmi.sablemesa.in) and YOUR_CRON_SECRET
-- with your real production URL and CRON_SECRET env var before running this section.
DO $$
BEGIN
  PERFORM cron.unschedule('bookmi-whatsapp-reminders');
EXCEPTION WHEN OTHERS THEN
  NULL;
END $$;

SELECT cron.schedule(
  'bookmi-whatsapp-reminders',
  '* * * * *',
  $$
  DO $job$
  BEGIN
    IF EXISTS (
      SELECT 1
      FROM public.appointments
      WHERE status IN ('pending', 'confirmed')
        AND (
          (reminder_1h_status = 'pending' AND slot_start > now() + interval '20 minutes' AND slot_start <= now() + interval '60 minutes')
          OR
          (reminder_15m_status = 'pending' AND slot_start > now() AND slot_start <= now() + interval '15 minutes')
        )
    ) THEN
      PERFORM net.http_post(
        url := 'YOUR_APP_URL/api/cron/reminders',
        headers := jsonb_build_object(
          'Content-Type', 'application/json',
          'x-cron-secret', 'YOUR_CRON_SECRET'
        ),
        body := '{}'::jsonb
      );
    END IF;
  END
  $job$;
  $$
);

-- 6. Daily cleanup of pg_cron run logs to preserve Supabase Free Plan 500 MB storage
DO $$
BEGIN
  PERFORM cron.unschedule('bookmi-cleanup-cron-logs');
EXCEPTION WHEN OTHERS THEN
  NULL;
END $$;

SELECT cron.schedule(
  'bookmi-cleanup-cron-logs',
  '0 3 * * *',
  $$DELETE FROM cron.job_run_details WHERE end_time < now() - interval '3 days';$$
);

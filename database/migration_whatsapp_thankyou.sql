-- ============================================================
-- BookMi — Incremental Thank-You & 1h-Removal Migration (Dev)
-- Run this ONLY on databases where the earlier 1h+15m
-- migration_whatsapp_reminders.sql was already applied.
-- (For fresh / Production DBs, run database/migration_whatsapp_reminders.sql.)
-- ============================================================

-- 1. Add post-appointment thank-you tracking columns
--    (Existing reminder_1h_* columns are left untouched for safe rollback.)
ALTER TABLE appointments
  ADD COLUMN IF NOT EXISTS thankyou_status text NOT NULL DEFAULT 'pending'
    CHECK (thankyou_status IN ('pending', 'processing', 'sent', 'skipped', 'failed')),
  ADD COLUMN IF NOT EXISTS thankyou_sent_at timestamptz;

-- 2. Backfill historical, cancelled, or already-ended appointments so past visits are skipped
UPDATE appointments
SET thankyou_status = 'skipped'
WHERE thankyou_status = 'pending'
  AND (
    status = 'cancelled'
    OR slot_end <= now()
  );

-- 3. Partial index for fast index-only due thank-you checks
CREATE INDEX IF NOT EXISTS idx_appointments_thankyou
  ON appointments (slot_end)
  WHERE status IN ('pending', 'confirmed') AND thankyou_status = 'pending';

-- 4. Replace pg_cron job to remove 1-hour reminder check and add thank-you check
-- IMPORTANT: Replace YOUR_APP_URL and YOUR_CRON_SECRET with your Dev app URL and CRON_SECRET.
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
          (reminder_15m_status = 'pending' AND slot_start > now() AND slot_start <= now() + interval '15 minutes')
          OR
          (thankyou_status = 'pending' AND slot_end <= now() AND slot_end > now() - interval '2 hours')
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

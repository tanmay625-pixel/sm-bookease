import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { processDueAppointmentReminders } from '@/lib/appointment-notifications';

export const dynamic = 'force-dynamic';

function sha256(value: string): Buffer {
  return crypto.createHash('sha256').update(value).digest();
}

function isAuthorizedCronRequest(request: NextRequest): { ok: true } | { ok: false; status: number; error: string } {
  const expectedSecret = process.env.CRON_SECRET;
  if (!expectedSecret) {
    console.error('[Cron Reminders] CRON_SECRET environment variable is not set');
    return { ok: false, status: 500, error: 'CRON_SECRET not configured' };
  }

  const headerSecret = request.headers.get('x-cron-secret');
  const authHeader = request.headers.get('authorization');
  const bearerSecret = authHeader?.startsWith('Bearer ')
    ? authHeader.slice('Bearer '.length).trim()
    : null;

  const provided = headerSecret || bearerSecret;
  if (!provided) {
    return { ok: false, status: 401, error: 'Unauthorized' };
  }

  const matches = crypto.timingSafeEqual(sha256(provided), sha256(expectedSecret));
  if (!matches) {
    return { ok: false, status: 401, error: 'Unauthorized' };
  }

  return { ok: true };
}

async function handleCron(request: NextRequest): Promise<NextResponse> {
  const authResult = isAuthorizedCronRequest(request);
  if (!authResult.ok) {
    return NextResponse.json({ error: authResult.error }, { status: authResult.status });
  }

  try {
    const summary = await processDueAppointmentReminders();
    return NextResponse.json({ ok: true, ...summary }, { status: 200 });
  } catch (err) {
    console.error('[Cron Reminders] Processing failed:', err);
    return NextResponse.json({ ok: false, error: 'Failed to process reminders' }, { status: 500 });
  }
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  return handleCron(request);
}

export async function GET(request: NextRequest): Promise<NextResponse> {
  return handleCron(request);
}

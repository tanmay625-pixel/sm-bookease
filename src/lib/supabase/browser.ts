'use client';

import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/lib/supabase/types';

let browserClient: SupabaseClient<Database> | null = null;

/**
 * Singleton browser Supabase client used solely for Realtime Broadcast
 * subscriptions. Auth persistence is disabled because portals authenticate
 * via Clerk or server-verified httpOnly cookies rather than Supabase Auth.
 */
export function getBrowserSupabaseClient(): SupabaseClient<Database> {
  if (!browserClient) {
    browserClient = createClient<Database>(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
      {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
        },
        realtime: {
          params: {
            eventsPerSecond: 5,
          },
        },
      }
    );
  }
  return browserClient;
}

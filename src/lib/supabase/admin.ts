import 'server-only';
import { createClient as create } from '@supabase/supabase-js';

/** Service-role client. Server-only: bypasses RLS. Use ONLY in route handlers/actions after validating input. */
export function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return create(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

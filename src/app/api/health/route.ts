import { NextResponse } from 'next/server';
import { createClient, hasSupabase } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

/** Open /api/health in a browser to see why services are missing. Returns no secrets. */
export async function GET() {
  const out: Record<string, unknown> = {
    env: {
      NEXT_PUBLIC_SUPABASE_URL: Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL),
      NEXT_PUBLIC_SUPABASE_ANON_KEY: Boolean(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY),
      SUPABASE_SERVICE_ROLE_KEY: Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY),
      NEXT_PUBLIC_SITE_URL: Boolean(process.env.NEXT_PUBLIC_SITE_URL),
    },
  };
  const db = createClient();
  if (!hasSupabase() || !db) return NextResponse.json({ ...out, ok: false, hint: 'Set the Supabase environment variables in Vercel, then redeploy.' });
  const probe = async (table: string) => {
    const { count, error } = await db.from(table).select('*', { count: 'exact', head: true });
    return error ? { error: `${error.code}: ${error.message}` } : { rows: count };
  };
  out.services = await probe('services');
  out.service_areas = await probe('service_areas');
  out.appointment_slots = await probe('appointment_slots');
  const { error } = await db.rpc('get_public_settings');
  out.get_public_settings = error ? { error: `${error.code}: ${error.message}` } : 'ok';
  const s = out.services as { error?: string; rows?: number | null };
  out.ok = !s.error && Boolean(s.rows);
  out.hint = s.error ? 'Run supabase/migrations/004_grants.sql (and check 001-003 ran).' : !s.rows ? 'Tables exist but have no visible rows: run supabase/seed.sql.' : 'Services are readable.';
  return NextResponse.json(out);
}

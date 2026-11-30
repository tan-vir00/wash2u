import { NextResponse } from 'next/server';
import { bookingSchema, flat } from '@/lib/validation';
import { createAdminClient } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

// Best-effort per-instance throttle (use Vercel WAF / Upstash for hard limits in production).
const hits = new Map<string, number[]>();
const limited = (ip: string) => {
  const now = Date.now(), recent = (hits.get(ip) ?? []).filter((t) => now - t < 60_000);
  recent.push(now); hits.set(ip, recent);
  return recent.length > 6;
};

export async function POST(req: Request) {
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown';
  if (limited(ip)) return NextResponse.json({ error: 'Too many requests. Please wait a minute.' }, { status: 429 });

  let body: unknown;
  try { body = await req.json(); } catch { return NextResponse.json({ error: 'Invalid request' }, { status: 400 }); }
  const parsed = bookingSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: 'Please check the form.', fields: flat(parsed.error) }, { status: 422 });

  const admin = createAdminClient(), session = createClient();
  if (!admin || !session) return NextResponse.json({ error: 'Booking is not available: the service is not configured.' }, { status: 503 });
  const { data: { user } } = await session.auth.getUser();   // verified server-side from the auth cookie

  // The database computes price, checks capacity and coverage atomically; nothing price-related is trusted from the client.
  const { data, error } = await admin.rpc('create_booking', { p: { ...parsed.data, customer_id: user?.id ?? null } });
  if (error) {
    const userFacing = error.code === 'P0001';   // exceptions raised by our own validation
    return NextResponse.json({ error: userFacing ? error.message : 'Could not create the booking. Please try again.' }, { status: userFacing ? 409 : 500 });
  }
  const res = NextResponse.json({ id: data.id, reference: data.reference }, { status: 201 });
  // Lets a guest re-open their confirmation page without exposing their phone number in the URL.
  res.cookies.set(`w2y_b_${data.reference}`, '1', { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', maxAge: 60 * 60 * 24, path: '/booking' });
  return res;
}

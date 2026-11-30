import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { todayDhaka } from '@/lib/format';

export const dynamic = 'force-dynamic';
const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** GET ?date=YYYY-MM-DD → slots for that day. GET ?days=14 → per-day open slot counts starting today (Dhaka). */
export async function GET(req: Request) {
  const db = createClient();
  if (!db) return NextResponse.json({ error: 'Not configured' }, { status: 503 });
  const q = new URL(req.url).searchParams;
  const date = q.get('date');
  if (date) {
    if (!DATE.test(date)) return NextResponse.json({ error: 'Invalid date' }, { status: 400 });
    const { data, error } = await db.rpc('slot_availability', { p_date: date });
    if (error) return NextResponse.json({ error: 'Could not load availability' }, { status: 500 });
    return NextResponse.json({ slots: data }, { headers: { 'Cache-Control': 'no-store' } });
  }
  const days = Math.min(Math.max(Number(q.get('days') ?? 14) || 14, 1), 60);
  const { data, error } = await db.rpc('day_availability', { p_from: todayDhaka(), p_days: days });
  if (error) return NextResponse.json({ error: 'Could not load availability' }, { status: 500 });
  return NextResponse.json({ days: data }, { headers: { 'Cache-Control': 'no-store' } });
}

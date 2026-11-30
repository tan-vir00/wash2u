import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { Flash } from '@/components/Flash';
import { bdt, fmtDateTime } from '@/lib/format';
import { markAdminNotificationsRead } from '@/app/actions/admin';

export default async function Dashboard({ searchParams }: { searchParams: { msg?: string; error?: string } }) {
  const db = createClient()!;
  await db.rpc('expire_subscriptions');
  const [{ data: st }, { data: notes }] = await Promise.all([
    db.rpc('admin_stats'),
    db.from('notifications').select('id, title, body, booking_id, created_at, read_at').eq('audience', 'admin').order('created_at', { ascending: false }).limit(10),
  ]);
  const s = (st ?? {}) as Record<string, number | { month: string; bookings: number; completed: number }[]>;
  const cards: [string, string | number][] = [
    ['Total bookings', s.total_bookings as number], ['Pending', s.pending as number], ['Confirmed / active', s.confirmed as number], ['Completed', s.completed as number],
    ['Cancelled', s.cancelled as number], ['Revenue (completed)', bdt((s.realized_revenue as number) ?? 0)], ['Open booking value', bdt((s.open_booking_value as number) ?? 0)],
    ['Customers', s.customers as number], ['Active subscriptions', s.active_subscriptions as number],
  ];
  const monthly = (s.monthly as { month: string; bookings: number; completed: number }[]) ?? [];
  const max = Math.max(1, ...monthly.map((m) => m.bookings));
  const unread = (notes ?? []).filter((n) => !n.read_at).length;
  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-extrabold">Dashboard</h1>
      <Flash {...searchParams} />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{cards.map(([l, v]) => <div key={l} className="card p-4"><p className="text-xs font-semibold uppercase tracking-wide text-muted">{l}</p><p className="mt-1 font-heading text-2xl font-extrabold text-navy">{v ?? 0}</p></div>)}</div>
      <div className="grid gap-6 xl:grid-cols-2">
        <section className="card p-5"><h2 className="font-bold">Monthly bookings</h2>
          {monthly.length ? <ul className="mt-4 space-y-3">{monthly.map((m) => (
            <li key={m.month} className="text-sm"><div className="flex justify-between"><span>{m.month}</span><span className="text-muted">{m.bookings} booked · {m.completed} completed</span></div>
              <div className="mt-1 h-2 rounded bg-slate-100"><div className="h-2 rounded bg-teal" style={{ width: `${(m.bookings / max) * 100}%` }} /></div></li>))}</ul> : <p className="mt-3 text-sm text-muted">No bookings yet.</p>}</section>
        <section className="card p-5"><div className="flex items-center justify-between"><h2 className="font-bold">Alerts {unread > 0 && <span className="ml-1 rounded-full bg-teal px-2 py-0.5 text-xs text-white">{unread}</span>}</h2>
          {unread > 0 && <form action={markAdminNotificationsRead}><button className="text-xs font-semibold text-teal">Mark all read</button></form>}</div>
          {(notes ?? []).length ? <ul className="mt-3 divide-y divide-slate-100 text-sm">{(notes ?? []).map((n) => (
            <li key={n.id} className={`py-2.5 ${n.read_at ? 'opacity-60' : ''}`}>{n.booking_id ? <Link className="font-semibold text-navy hover:text-teal" href={`/admin/bookings/${n.booking_id}`}>{n.title}</Link> : <span className="font-semibold">{n.title}</span>}
              <p className="text-muted">{n.body}</p><p className="text-xs text-muted">{fmtDateTime(n.created_at)}</p></li>))}</ul> : <p className="mt-3 text-sm text-muted">No alerts.</p>}</section>
      </div>
    </div>
  );
}

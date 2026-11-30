import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Star } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { getAreas, getSessionUser } from '@/lib/data';
import { Empty, StatusBadge } from '@/components/ui';
import { bdt, fmtDate, fmtDateTime, slotLabel, todayDhaka } from '@/lib/format';
import { addAddress, addVehicle, cancelBooking, deleteAddress, deleteVehicle, markNotificationsRead, submitReview } from '@/app/actions/account';
import { logout } from '@/app/actions/auth';
import type { BookingStatus } from '@/lib/types';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'My Account', robots: { index: false } };

interface Row { id: string; reference: string; service_date: string; status: BookingStatus; total: number; vehicle_type: string; appointment_slots: { start_time: string; end_time: string }; booking_items: { name: string; kind: string }[]; reviews: { rating: number }[] }

export default async function Account({ searchParams }: { searchParams: { msg?: string; error?: string; subscribed?: string } }) {
  const user = await getSessionUser(); const db = createClient();
  if (!user || !db) redirect('/login?next=/account');
  const [b, subs, vehicles, addresses, notes, areas] = await Promise.all([
    db.from('bookings').select('id, reference, service_date, status, total, vehicle_type, appointment_slots!bookings_slot_id_fkey(start_time,end_time), booking_items(name, kind), reviews(rating)').order('service_date', { ascending: false }),
    db.from('subscriptions').select('id, vehicle_type, washes_total, washes_used, starts_on, expires_on, status, price, subscription_plans(name)').order('created_at', { ascending: false }),
    db.from('vehicles').select('*').order('created_at', { ascending: false }),
    db.from('customer_addresses').select('*').order('created_at', { ascending: false }),
    db.from('notifications').select('id, title, body, created_at, read_at').eq('audience', 'user').order('created_at', { ascending: false }).limit(8),
    getAreas(),
  ]);
  const rows = (b.data ?? []) as unknown as Row[];
  const today = todayDhaka();
  const upcoming = rows.filter((r) => ['pending', 'confirmed', 'assigned', 'on_the_way', 'in_progress'].includes(r.status)).sort((x, y) => x.service_date.localeCompare(y.service_date));
  const past = rows.filter((r) => !upcoming.includes(r));
  const unread = (notes.data ?? []).filter((n) => !n.read_at).length;
  void today;

  const Booking = ({ r }: { r: Row }) => (
    <li className="card p-4 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div><Link href={`/booking/confirmation?ref=${r.reference}`} className="font-bold text-navy hover:text-teal">{r.reference}</Link><p className="text-muted">{r.booking_items.map((i) => i.name).join(' + ')}</p></div>
        <StatusBadge status={r.status} />
      </div>
      <p className="mt-2">{fmtDate(r.service_date)} · {slotLabel(r.appointment_slots)} · <strong>{bdt(r.total)}</strong></p>
      {['pending', 'confirmed'].includes(r.status) && (
        <form action={cancelBooking} className="mt-3 flex flex-wrap gap-2"><input type="hidden" name="booking" value={r.id} />
          <input name="reason" placeholder="Reason (optional)" className="input max-w-xs !py-1.5" /><button className="btn-secondary btn-sm">Cancel booking</button></form>)}
      {r.status === 'completed' && (r.reviews.length ? <p className="mt-2 flex items-center gap-1 text-amber-600"><Star size={14} fill="currentColor" />You rated this {r.reviews[0].rating}/5</p> : (
        <form action={submitReview} className="mt-3 grid gap-2 sm:grid-cols-[110px_1fr_auto]"><input type="hidden" name="booking" value={r.id} />
          <select name="rating" aria-label="Rating" className="input !py-1.5" defaultValue="5">{[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} ★</option>)}</select>
          <input name="comment" placeholder="How was your wash?" className="input !py-1.5" /><button className="btn-primary btn-sm">Submit feedback</button></form>))}
    </li>
  );

  return (
    <div className="container-x section">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div><h1 className="text-3xl font-extrabold">Hello, {user.full_name.split(' ')[0] || 'there'}</h1><p className="text-sm text-muted">{user.email} {user.phone && `· ${user.phone}`}</p></div>
        <div className="flex gap-2"><Link href="/book" className="btn-primary btn-sm">New booking</Link><form action={logout}><button className="btn-secondary btn-sm">Log out</button></form></div>
      </div>
      {searchParams.msg && <p role="status" className="mt-4 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{searchParams.msg}</p>}
      {searchParams.error && <p role="alert" className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{searchParams.error}</p>}
      {searchParams.subscribed && <p role="status" className="mt-4 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">Subscription requested. It becomes usable once our team activates it.</p>}

      <div className="mt-8 grid gap-10 lg:grid-cols-[1.4fr_1fr]">
        <div className="space-y-10">
          <section><h2 className="text-xl font-bold">Upcoming appointments</h2>
            {upcoming.length ? <ul className="mt-4 space-y-3">{upcoming.map((r) => <Booking key={r.id} r={r} />)}</ul> : <div className="mt-4"><Empty>No upcoming bookings. <Link href="/book" className="font-semibold text-teal">Book a wash</Link></Empty></div>}</section>
          <section><h2 className="text-xl font-bold">Booking history</h2>
            {past.length ? <ul className="mt-4 space-y-3">{past.map((r) => <Booking key={r.id} r={r} />)}</ul> : <div className="mt-4"><Empty>Completed and cancelled bookings appear here.</Empty></div>}</section>
          <section id="subscriptions"><h2 className="text-xl font-bold">Subscriptions</h2>
            {(subs.data ?? []).length ? <ul className="mt-4 space-y-3">{(subs.data ?? []).map((s) => (
              <li key={s.id} className="card p-4 text-sm"><div className="flex justify-between gap-2"><p className="font-bold text-navy">{(s.subscription_plans as unknown as { name: string }).name} <span className="font-normal capitalize text-muted">· {s.vehicle_type}</span></p><span className="rounded-md bg-surface px-2 py-0.5 text-xs font-semibold capitalize">{s.status}</span></div>
                <p className="mt-1">{s.washes_total - s.washes_used} of {s.washes_total} washes left{s.expires_on && ` · valid until ${fmtDate(s.expires_on)}`}{s.status === 'pending' && ' · awaiting activation'}</p></li>))}</ul>
              : <div className="mt-4"><Empty>No subscriptions. <Link href="/subscription" className="font-semibold text-teal">View plans</Link></Empty></div>}</section>
        </div>

        <div className="space-y-10">
          <section><div className="flex items-center justify-between"><h2 className="text-xl font-bold">Notifications {unread > 0 && <span className="ml-1 rounded-full bg-teal px-2 py-0.5 text-xs text-white">{unread}</span>}</h2>
            {unread > 0 && <form action={markNotificationsRead}><button className="text-xs font-semibold text-teal">Mark all read</button></form>}</div>
            {(notes.data ?? []).length ? <ul className="mt-4 space-y-2">{(notes.data ?? []).map((n) => <li key={n.id} className={`card p-3 text-sm ${n.read_at ? 'opacity-70' : ''}`}><p className="font-semibold">{n.title}</p><p className="text-muted">{n.body}</p><p className="mt-1 text-xs text-muted">{fmtDateTime(n.created_at)}</p></li>)}</ul> : <div className="mt-4"><Empty>No notifications yet.</Empty></div>}</section>
          <section><h2 className="text-xl font-bold">Saved vehicles</h2>
            <ul className="mt-4 space-y-2">{(vehicles.data ?? []).map((v) => <li key={v.id} className="card flex items-center justify-between p-3 text-sm"><span className="capitalize">{[v.type, v.brand, v.model, v.registration_no].filter(Boolean).join(' · ')}</span><form action={deleteVehicle}><input type="hidden" name="id" value={v.id} /><button className="text-xs font-semibold text-red-600">Remove</button></form></li>)}</ul>
            <form action={addVehicle} className="card mt-3 grid gap-2 p-4 text-sm"><select name="type" className="input" aria-label="Type" defaultValue="car"><option value="car">Car</option><option value="motorcycle">Motorcycle</option></select>
              <input name="brand" placeholder="Brand" className="input" /><input name="model" placeholder="Model" className="input" /><input name="registration_no" placeholder="Registration no." className="input" /><button className="btn-dark btn-sm">Save vehicle</button></form></section>
          <section><h2 className="text-xl font-bold">Saved addresses</h2>
            <ul className="mt-4 space-y-2">{(addresses.data ?? []).map((a) => <li key={a.id} className="card flex items-start justify-between gap-3 p-3 text-sm"><span><strong>{a.label}</strong><br /><span className="text-muted">{a.address}</span></span><form action={deleteAddress}><input type="hidden" name="id" value={a.id} /><button className="text-xs font-semibold text-red-600">Remove</button></form></li>)}</ul>
            <form action={addAddress} className="card mt-3 grid gap-2 p-4 text-sm"><input name="label" placeholder="Label (e.g. Home)" className="input" /><select name="kind" className="input" aria-label="Kind" defaultValue="home"><option value="home">Home</option><option value="office">Office</option><option value="other">Other</option></select>
              <select name="area_id" className="input" aria-label="Area" defaultValue=""><option value="">Area</option>{areas.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select>
              <textarea name="address" rows={2} placeholder="Full address" className="input" /><input name="map_link" placeholder="Google Maps link (optional)" className="input" /><button className="btn-dark btn-sm">Save address</button></form></section>
        </div>
      </div>
    </div>
  );
}

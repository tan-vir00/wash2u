import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { CheckCircle2, Phone } from 'lucide-react';
import { createAdminClient } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';
import { getSettings } from '@/lib/data';
import { PageHero, StatusBadge } from '@/components/ui';
import { STATUS_LABEL, STATUS_ORDER, bdt, fmtDate, fmtDateTime, slotLabel } from '@/lib/format';
import type { BookingStatus } from '@/lib/types';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Booking Confirmation', robots: { index: false } };

const digits = (s: string) => s.replace(/\D/g, '').slice(-10);

export default async function Confirmation({ searchParams }: { searchParams: { ref?: string; phone?: string } }) {
  const ref = searchParams.ref?.trim().toUpperCase();
  const lookup = (note?: string) => (
    <>
      <PageHero eyebrow="Booking" title="Track your booking" />
      <div className="container-x section max-w-md">
        {note && <p role="alert" className="mb-4 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">{note}</p>}
        <form className="card space-y-4 p-6" method="get">
          <div><label className="label" htmlFor="ref">Booking ID</label><input id="ref" name="ref" defaultValue={ref} className="input" placeholder="W2Y-240101-ABC123" required /></div>
          <div><label className="label" htmlFor="phone">Phone number used for booking</label><input id="phone" name="phone" className="input" inputMode="tel" required /></div>
          <button className="btn-primary w-full">Find booking</button>
        </form>
      </div>
    </>
  );
  if (!ref) return lookup();

  const admin = createAdminClient();
  if (!admin) return lookup('The service is not configured.');
  const { data: b } = await admin.from('bookings')
    .select('*, booking_items(*), booking_status_history(*), appointment_slots!bookings_slot_id_fkey(start_time,end_time), service_areas(name), cleaner_assignments(cleaners(full_name))')
    .eq('reference', ref).maybeSingle();

  const session = createClient();
  const { data: { user } } = session ? await session.auth.getUser() : { data: { user: null } };
  const allowed = b && (cookies().has(`w2y_b_${ref}`) || (user && b.customer_id === user.id) || (searchParams.phone && digits(searchParams.phone) === digits(b.customer_phone)));
  if (!b || !allowed) return lookup(b || searchParams.phone ? 'We could not find a booking matching those details.' : undefined);

  const s = await getSettings();
  const status = b.status as BookingStatus;
  const slot = b.appointment_slots as { start_time: string; end_time: string };
  const cleaner = (b.cleaner_assignments as unknown as { cleaners: { full_name: string } | null } | null)?.cleaners?.full_name;
  const history = [...(b.booking_status_history as { id: string; status: BookingStatus; note: string | null; created_at: string }[])].sort((x, y) => x.created_at.localeCompare(y.created_at));
  const idx = STATUS_ORDER.indexOf(status);
  return (
    <>
      <PageHero eyebrow="Booking" title={status === 'cancelled' ? 'This booking was cancelled' : 'Booking request received'} />
      <div className="container-x section max-w-3xl space-y-6">
        <div className="card flex flex-wrap items-center justify-between gap-4 p-6">
          <div className="flex items-center gap-3"><CheckCircle2 className="text-teal" /><div><p className="text-xs font-semibold uppercase tracking-wide text-muted">Booking ID</p><p className="font-heading text-xl font-extrabold text-navy">{b.reference}</p></div></div>
          <StatusBadge status={status} />
        </div>
        {status === 'pending' && <p className="rounded-xl bg-amber-50 p-4 text-sm text-amber-900">Your request is <strong>pending</strong>. It is confirmed only when our team accepts it. Keep your Booking ID to check the status here.</p>}

        {status !== 'cancelled' && (
          <ol className="card grid grid-cols-3 gap-2 p-5 text-center text-xs sm:grid-cols-6" aria-label="Status">
            {STATUS_ORDER.map((st, i) => <li key={st} className={`rounded-lg px-1 py-2 font-semibold ${i <= idx ? 'bg-teal text-white' : 'bg-slate-100 text-slate-400'}`}>{STATUS_LABEL[st]}</li>)}
          </ol>)}

        <div className="card grid gap-5 p-6 text-sm sm:grid-cols-2">
          <div><p className="text-xs font-semibold uppercase text-muted">Appointment</p><p className="mt-1 font-semibold">{fmtDate(b.service_date)}</p><p>{slotLabel(slot)}</p></div>
          <div><p className="text-xs font-semibold uppercase text-muted">Location</p><p className="mt-1 font-semibold capitalize">{b.location_kind} · {(b.service_areas as { name: string } | null)?.name}</p><p>{b.address}</p></div>
          <div><p className="text-xs font-semibold uppercase text-muted">Customer</p><p className="mt-1 font-semibold">{b.customer_name}</p><p>{b.customer_phone}</p></div>
          <div><p className="text-xs font-semibold uppercase text-muted">Vehicle</p><p className="mt-1 font-semibold capitalize">{[b.vehicle_type, b.vehicle_brand, b.vehicle_model, b.registration_no].filter(Boolean).join(' · ')}</p></div>
          {cleaner && <div><p className="text-xs font-semibold uppercase text-muted">Assigned cleaner</p><p className="mt-1 font-semibold">{cleaner}</p></div>}
        </div>

        <div className="card p-6 text-sm">
          <h2 className="text-base font-bold">Price</h2>
          <ul className="mt-3 space-y-1.5">{(b.booking_items as { id: string; name: string; unit_price: number }[]).map((i) => <li key={i.id} className="flex justify-between"><span>{i.name}</span><span>{bdt(i.unit_price)}</span></li>)}
            {Number(b.discount) > 0 && <li className="flex justify-between text-teal-600"><span>Subscription wash</span><span>−{bdt(b.discount)}</span></li>}</ul>
          <div className="mt-3 flex justify-between border-t border-slate-200 pt-3 text-base font-bold"><span>Total payable</span><span>{bdt(b.total)}</span></div>
          <p className="mt-2 text-xs text-muted">Payment: {b.payment_method === 'cash_on_service' ? 'Cash on service' : b.payment_method} · {b.payment_status}</p>
        </div>

        <div className="card p-6 text-sm"><h2 className="text-base font-bold">Status history</h2>
          <ol className="mt-3 space-y-2">{history.map((h) => <li key={h.id} className="flex flex-wrap items-center justify-between gap-2"><span><StatusBadge status={h.status} /> <span className="ml-2 text-muted">{h.note}</span></span><span className="text-xs text-muted">{fmtDateTime(h.created_at)}</span></li>)}</ol></div>

        {(s.support_phone || s.support_email) && (
          <p className="flex items-center gap-2 text-sm text-muted"><Phone size={16} />Need to change something? Contact us {s.support_phone && <a className="font-semibold text-navy" href={`tel:${s.support_phone}`}>{s.support_phone}</a>} {s.support_email && <a className="font-semibold text-navy" href={`mailto:${s.support_email}`}>{s.support_email}</a>}</p>)}
      </div>
    </>
  );
}

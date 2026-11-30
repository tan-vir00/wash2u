import Link from 'next/link';
import { notFound } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { Flash } from '@/components/Flash';
import { StatusBadge } from '@/components/ui';
import { bdt, fmtDate, fmtDateTime, slotLabel, STATUS_LABEL, todayDhaka } from '@/lib/format';
import { assignCleaner, reschedule, setStatus } from '@/app/actions/admin';
import type { BookingStatus } from '@/lib/types';

// Mirrors update_booking_status(): the database is the source of truth and re-validates every transition.
const NEXT: Record<BookingStatus, BookingStatus[]> = { pending: ['confirmed', 'cancelled'], confirmed: ['cancelled'], assigned: ['on_the_way', 'cancelled'], on_the_way: ['in_progress', 'cancelled'], in_progress: ['completed', 'cancelled'], completed: [], cancelled: [] };

export default async function BookingDetail({ params, searchParams }: { params: { id: string }; searchParams: { msg?: string; error?: string; date?: string } }) {
  const db = createClient()!;
  const { data: b } = await db.from('bookings').select('*, booking_items(*), booking_status_history(*), appointment_slots!bookings_slot_id_fkey(start_time,end_time), alt:appointment_slots!bookings_alt_slot_id_fkey(start_time,end_time), service_areas(name), cleaner_assignments(cleaner_id, cleaners(full_name, phone)), booking_financials(*)').eq('id', params.id).maybeSingle();
  if (!b) notFound();
  const status = b.status as BookingStatus;
  const [{ data: cleaners }, { data: slotRows }] = await Promise.all([
    db.from('cleaners').select('id, full_name, available').eq('active', true).order('full_name'),
    searchParams.date ? db.rpc('slot_availability', { p_date: searchParams.date }) : Promise.resolve({ data: [] }),
  ]);
  const asg = b.cleaner_assignments as unknown as { cleaner_id: string; cleaners: { full_name: string; phone: string } } | null;
  const fin = b.booking_financials as unknown as { eligible_amount: number; commission_amount: number; cleaner_amount: number; commission_rate: number } | null;
  const hist = [...(b.booking_status_history as { id: string; status: BookingStatus; note: string | null; created_at: string }[])].sort((x, y) => x.created_at.localeCompare(y.created_at));
  const slots = (slotRows ?? []) as { slot_id: string; start_time: string; end_time: string; available: boolean; remaining: number }[];
  return (
    <div className="space-y-6">
      <Link href="/admin/bookings" className="text-sm font-semibold text-teal">← All bookings</Link>
      <div className="flex flex-wrap items-center justify-between gap-3"><h1 className="text-2xl font-extrabold">{b.reference}</h1><StatusBadge status={status} /></div>
      <Flash msg={searchParams.msg} error={searchParams.error} />

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="card space-y-1.5 p-5 text-sm"><h2 className="mb-2 font-bold">Customer & location</h2>
          <p><strong>{b.customer_name}</strong> · <a className="text-teal" href={`tel:${b.customer_phone}`}>{b.customer_phone}</a></p>{b.customer_email && <p>{b.customer_email}</p>}
          <p className="capitalize">{b.location_kind} · {(b.service_areas as { name: string } | null)?.name}</p><p>{b.address}</p>
          {b.map_link && <p><a className="text-teal underline" href={b.map_link} target="_blank" rel="noopener noreferrer">Open map link</a></p>}
          {b.instructions && <p className="text-muted">Note: {b.instructions}</p>}</section>
        <section className="card space-y-1.5 p-5 text-sm"><h2 className="mb-2 font-bold">Appointment & vehicle</h2>
          <p>{fmtDate(b.service_date)} · {slotLabel(b.appointment_slots as { start_time: string; end_time: string })}</p>
          {b.alt && <p className="text-muted">Alternative: {slotLabel(b.alt as { start_time: string; end_time: string })}</p>}
          <p className="capitalize">{[b.vehicle_type, b.vehicle_brand, b.vehicle_model, b.registration_no].filter(Boolean).join(' · ')}</p>
          <p>Cleaner: {asg ? `${asg.cleaners.full_name} (${asg.cleaners.phone})` : <span className="text-muted">not assigned</span>}</p></section>
      </div>

      <section className="card p-5 text-sm"><h2 className="mb-2 font-bold">Items & price</h2>
        <ul className="space-y-1">{(b.booking_items as { id: string; name: string; unit_price: number; kind: string }[]).map((i) => <li key={i.id} className="flex justify-between"><span>{i.name} <span className="text-xs text-muted">({i.kind})</span></span><span>{bdt(i.unit_price)}</span></li>)}</ul>
        {Number(b.discount) > 0 && <p className="mt-1 flex justify-between text-teal-600"><span>Subscription cover</span><span>−{bdt(b.discount)}</span></p>}
        <p className="mt-2 flex justify-between border-t border-slate-200 pt-2 font-bold"><span>Total ({b.payment_method.replace(/_/g, ' ')} · {b.payment_status})</span><span>{bdt(b.total)}</span></p>
        {fin && <p className="mt-2 rounded-lg bg-surface p-3 text-xs">Realized: eligible {bdt(fin.eligible_amount)} → commission {bdt(fin.commission_amount)} ({(fin.commission_rate * 100).toFixed(0)}%) · cleaner {bdt(fin.cleaner_amount)}</p>}</section>

      {(NEXT[status].length > 0 || status === 'confirmed' || status === 'assigned') && (
        <section className="card space-y-5 p-5 text-sm"><h2 className="font-bold">Actions</h2>
          {NEXT[status].length > 0 && (
            <form action={setStatus} className="flex flex-wrap items-end gap-2"><input type="hidden" name="id" value={b.id} />
              <div className="min-w-[200px] flex-1"><label className="label" htmlFor="note">Note (optional)</label><input id="note" name="note" className="input" /></div>
              {NEXT[status].map((st) => <button key={st} name="status" value={st} className={st === 'cancelled' ? 'btn-secondary' : 'btn-primary'}>{st === 'confirmed' ? 'Confirm' : st === 'cancelled' ? (status === 'pending' ? 'Reject / cancel' : 'Cancel booking') : `Mark ${STATUS_LABEL[st].toLowerCase()}`}</button>)}</form>)}
          {(status === 'confirmed' || status === 'assigned') && (
            <form action={assignCleaner} className="flex flex-wrap items-end gap-2"><input type="hidden" name="id" value={b.id} />
              <div className="min-w-[200px] flex-1"><label className="label" htmlFor="cl">{status === 'assigned' ? 'Reassign cleaner' : 'Assign cleaner'}</label>
                <select id="cl" name="cleaner" className="input" defaultValue={asg?.cleaner_id ?? ''} required><option value="" disabled>Select cleaner</option>{(cleaners ?? []).map((c) => <option key={c.id} value={c.id}>{c.full_name}{c.available ? '' : ' (marked unavailable)'}</option>)}</select></div>
              <button className="btn-dark">Assign</button></form>)}
          {['pending', 'confirmed', 'assigned'].includes(status) && (
            <div><h3 className="label">Reschedule</h3>
              <form className="flex flex-wrap items-end gap-2"><input type="date" name="date" min={todayDhaka()} defaultValue={searchParams.date} aria-label="New date" className="input max-w-[180px]" /><button className="btn-secondary btn-sm">Load slots</button></form>
              {searchParams.date && (slots.length ? (
                <form action={reschedule} className="mt-3 flex flex-wrap items-end gap-2"><input type="hidden" name="id" value={b.id} /><input type="hidden" name="date" value={searchParams.date} />
                  <select name="slot" className="input max-w-xs" required defaultValue="">{<option value="" disabled>Select slot</option>}{slots.map((sl) => <option key={sl.slot_id} value={sl.slot_id} disabled={!sl.available}>{slotLabel(sl)} {sl.available ? `(${sl.remaining} left)` : '(unavailable)'}</option>)}</select>
                  <input name="note" placeholder="Note" className="input max-w-xs" /><button className="btn-primary btn-sm">Reschedule</button></form>) : <p className="mt-2 text-xs text-muted">No slots on that date.</p>)}</div>)}
        </section>)}

      <section className="card p-5 text-sm"><h2 className="mb-2 font-bold">History</h2>
        <ol className="space-y-2">{hist.map((h) => <li key={h.id} className="flex flex-wrap justify-between gap-2"><span><StatusBadge status={h.status} /> <span className="ml-2 text-muted">{h.note}</span></span><span className="text-xs text-muted">{fmtDateTime(h.created_at)}</span></li>)}</ol></section>
    </div>
  );
}

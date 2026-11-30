import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { StatusBadge, Empty } from '@/components/ui';
import { bdt, fmtDate, slotLabel, STATUS_LABEL } from '@/lib/format';
import type { BookingStatus } from '@/lib/types';

interface Row { id: string; reference: string; customer_name: string; customer_phone: string; service_date: string; status: BookingStatus; total: number; vehicle_type: string; appointment_slots: { start_time: string; end_time: string }; service_areas: { name: string } | null }

export default async function Bookings({ searchParams }: { searchParams: { q?: string; status?: string; from?: string; to?: string; page?: string } }) {
  const db = createClient()!;
  const page = Math.max(1, Number(searchParams.page) || 1), size = 25;
  let q = db.from('bookings').select('id, reference, customer_name, customer_phone, service_date, status, total, vehicle_type, appointment_slots!bookings_slot_id_fkey(start_time,end_time), service_areas(name)', { count: 'exact' })
    .order('service_date', { ascending: false }).order('created_at', { ascending: false }).range((page - 1) * size, page * size - 1);
  if (searchParams.q) q = q.ilike('reference', `%${searchParams.q.trim().replace(/[%,]/g, '')}%`);
  if (searchParams.status && searchParams.status in STATUS_LABEL) q = q.eq('status', searchParams.status);
  if (searchParams.from) q = q.gte('service_date', searchParams.from);
  if (searchParams.to) q = q.lte('service_date', searchParams.to);
  const { data, count } = await q;
  const rows = (data ?? []) as unknown as Row[];
  const qs = (p: number) => new URLSearchParams({ ...Object.fromEntries(Object.entries(searchParams).filter(([, v]) => v)), page: String(p) }).toString();
  return (
    <div>
      <h1 className="text-2xl font-extrabold">Bookings</h1>
      <form className="card mt-5 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-5">
        <input name="q" defaultValue={searchParams.q} placeholder="Booking ID" aria-label="Booking ID" className="input" />
        <select name="status" defaultValue={searchParams.status ?? ''} aria-label="Status" className="input"><option value="">All statuses</option>{Object.entries(STATUS_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
        <input type="date" name="from" defaultValue={searchParams.from} aria-label="From date" className="input" />
        <input type="date" name="to" defaultValue={searchParams.to} aria-label="To date" className="input" />
        <button className="btn-dark">Filter</button>
      </form>
      {rows.length ? (
        <div className="card mt-5 overflow-x-auto"><table className="w-full min-w-[720px] text-left text-sm">
          <thead className="border-b border-slate-200 text-xs uppercase tracking-wide text-muted"><tr>{['Booking', 'Customer', 'When', 'Area', 'Total', 'Status'].map((h) => <th key={h} className="px-4 py-3 font-semibold">{h}</th>)}</tr></thead>
          <tbody className="divide-y divide-slate-100">{rows.map((r) => (
            <tr key={r.id} className="hover:bg-surface"><td className="px-4 py-3"><Link className="font-semibold text-navy hover:text-teal" href={`/admin/bookings/${r.id}`}>{r.reference}</Link><p className="text-xs capitalize text-muted">{r.vehicle_type}</p></td>
              <td className="px-4 py-3">{r.customer_name}<p className="text-xs text-muted">{r.customer_phone}</p></td>
              <td className="px-4 py-3">{fmtDate(r.service_date)}<p className="text-xs text-muted">{slotLabel(r.appointment_slots)}</p></td>
              <td className="px-4 py-3">{r.service_areas?.name}</td><td className="px-4 py-3 font-semibold">{bdt(r.total)}</td><td className="px-4 py-3"><StatusBadge status={r.status} /></td></tr>))}</tbody></table></div>
      ) : <div className="mt-5"><Empty>No bookings match.</Empty></div>}
      <div className="mt-4 flex items-center justify-between text-sm text-muted"><span>{count ?? 0} total</span>
        <span className="flex gap-2">{page > 1 && <Link className="btn-secondary btn-sm" href={`?${qs(page - 1)}`}>Previous</Link>}{(count ?? 0) > page * size && <Link className="btn-secondary btn-sm" href={`?${qs(page + 1)}`}>Next</Link>}</span></div>
    </div>
  );
}

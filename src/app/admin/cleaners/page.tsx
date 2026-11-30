import { createClient } from '@/lib/supabase/server';
import { Flash } from '@/components/Flash';
import { bdt } from '@/lib/format';
import { saveCleaner } from '@/app/actions/admin';

type C = { id: string; full_name: string; phone: string; notes: string | null; active: boolean; available: boolean };
const Form = ({ c }: { c?: C }) => (
  <form action={saveCleaner} className="mt-3 grid gap-3 text-sm sm:grid-cols-2">{c && <input type="hidden" name="id" value={c.id} />}
    <div><label className="label">Full name</label><input name="full_name" defaultValue={c?.full_name} required className="input" /></div>
    <div><label className="label">Phone</label><input name="phone" defaultValue={c?.phone} required className="input" /></div>
    <div className="sm:col-span-2"><label className="label">Notes</label><input name="notes" defaultValue={c?.notes ?? ''} className="input" /></div>
    {c && <div className="flex gap-5 sm:col-span-2"><label className="flex items-center gap-2"><input type="checkbox" name="active" defaultChecked={c.active} className="accent-teal" />Active</label><label className="flex items-center gap-2"><input type="checkbox" name="available" defaultChecked={c.available} className="accent-teal" />Available</label></div>}
    <div className="sm:col-span-2"><button className="btn-primary btn-sm">{c ? 'Save' : 'Add cleaner'}</button></div></form>
);

export default async function Cleaners({ searchParams }: { searchParams: { msg?: string; error?: string } }) {
  const db = createClient()!;
  const [{ data: cl }, { data: asg }, { data: fin }] = await Promise.all([
    db.from('cleaners').select('*').order('full_name'),
    db.from('cleaner_assignments').select('cleaner_id, bookings(status)'),
    db.from('cleaner_assignments').select('cleaner_id, booking_id'),
  ]);
  const finRows = await db.from('booking_financials').select('booking_id, cleaner_amount');
  const earn = new Map((finRows.data ?? []).map((f) => [f.booking_id, Number(f.cleaner_amount)]));
  void fin;
  const stats = new Map<string, { done: number; open: number; earned: number }>();
  (asg ?? []).forEach((a) => { const st = (a.bookings as unknown as { status: string } | null)?.status; const m = stats.get(a.cleaner_id) ?? { done: 0, open: 0, earned: 0 }; if (st === 'completed') m.done++; else if (st && st !== 'cancelled') m.open++; stats.set(a.cleaner_id, m); });
  (fin ?? []).forEach((a) => { const m = stats.get(a.cleaner_id); if (m) m.earned += earn.get(a.booking_id) ?? 0; });
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-extrabold">Cleaners</h1><Flash {...searchParams} />
      <div className="space-y-3">{((cl ?? []) as C[]).map((c) => { const m = stats.get(c.id) ?? { done: 0, open: 0, earned: 0 }; return (
        <details key={c.id} className="card p-4"><summary className="flex cursor-pointer flex-wrap items-center justify-between gap-2 text-sm"><span className="font-semibold text-navy">{c.full_name} <span className="font-normal text-muted">· {c.phone}</span></span>
          <span className="text-muted">{m.done} completed · {m.open} open · earned {bdt(m.earned)} · {c.active ? (c.available ? 'Available' : 'Unavailable') : 'Inactive'}</span></summary><Form c={c} /></details>); })}
        {!(cl ?? []).length && <p className="text-sm text-muted">No cleaners yet. Add one below to start assigning bookings.</p>}</div>
      <details className="card p-4"><summary className="cursor-pointer font-semibold text-navy">+ Add cleaner</summary><Form /></details>
    </div>
  );
}

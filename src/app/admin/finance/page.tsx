import { createClient } from '@/lib/supabase/server';
import { bdt } from '@/lib/format';

export default async function Finance() {
  const db = createClient()!;
  const [{ data: fin }, { data: open }] = await Promise.all([
    db.from('booking_financials').select('eligible_amount, commission_amount, cleaner_amount, completed_at').order('completed_at', { ascending: false }),
    db.from('bookings').select('total').in('status', ['pending', 'confirmed', 'assigned', 'on_the_way', 'in_progress']),
  ]);
  const rows = fin ?? [];
  const sum = (k: 'eligible_amount' | 'commission_amount' | 'cleaner_amount') => rows.reduce((t, r) => t + Number(r[k]), 0);
  const monthly = new Map<string, { n: number; commission: number }>();
  rows.forEach((r) => { const m = new Date(r.completed_at).toLocaleDateString('en-CA', { timeZone: 'Asia/Dhaka' }).slice(0, 7); const a = monthly.get(m) ?? { n: 0, commission: 0 }; a.n++; a.commission += Number(r.commission_amount); monthly.set(m, a); });
  const cards: [string, string][] = [['Completed bookings', String(rows.length)], ['Total completed booking value', bdt(sum('eligible_amount'))], ['Realized platform commission', bdt(sum('commission_amount'))], ['Cleaner allocation', bdt(sum('cleaner_amount'))], ['Open (not yet realized) value', bdt((open ?? []).reduce((t, r) => t + Number(r.total), 0))]];
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-extrabold">Finance</h1>
      <p className="text-sm text-muted">Only completed bookings count. The commission rate in force at completion is stored with each booking, so changing it later never rewrites history. Pending and cancelled bookings are never counted as revenue.</p>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{cards.map(([l, v]) => <div key={l} className="card p-4"><p className="text-xs font-semibold uppercase tracking-wide text-muted">{l}</p><p className="mt-1 font-heading text-2xl font-extrabold text-navy">{v}</p></div>)}</div>
      <section className="card overflow-x-auto"><table className="w-full text-left text-sm"><thead className="border-b border-slate-200 text-xs uppercase tracking-wide text-muted"><tr><th className="px-4 py-3">Month</th><th className="px-4 py-3">Completed</th><th className="px-4 py-3">Commission</th></tr></thead>
        <tbody className="divide-y divide-slate-100">{[...monthly.entries()].map(([m, a]) => <tr key={m}><td className="px-4 py-3">{m}</td><td className="px-4 py-3">{a.n}</td><td className="px-4 py-3 font-semibold">{bdt(a.commission)}</td></tr>)}{!monthly.size && <tr><td className="px-4 py-4 text-muted" colSpan={3}>No completed bookings yet.</td></tr>}</tbody></table></section>
    </div>
  );
}

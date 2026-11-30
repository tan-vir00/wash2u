import { createClient } from '@/lib/supabase/server';
import { Empty } from '@/components/ui';
import { bdt, fmtDate } from '@/lib/format';

export default async function Customers({ searchParams }: { searchParams: { q?: string } }) {
  const db = createClient()!;
  let q = db.from('users').select('id, full_name, phone, email, created_at').eq('role', 'customer').order('created_at', { ascending: false }).limit(100);
  if (searchParams.q) { const t = searchParams.q.trim().replace(/[%,()]/g, ''); q = q.or(`full_name.ilike.%${t}%,phone.ilike.%${t}%,email.ilike.%${t}%`); }
  const { data: users } = await q;
  const ids = (users ?? []).map((u) => u.id);
  const { data: bk } = ids.length ? await db.from('bookings').select('customer_id, total, status').in('customer_id', ids) : { data: [] };
  const agg = new Map<string, { n: number; spent: number }>();
  (bk ?? []).forEach((b) => { const a = agg.get(b.customer_id!) ?? { n: 0, spent: 0 }; a.n++; if (b.status === 'completed') a.spent += Number(b.total); agg.set(b.customer_id!, a); });
  return (
    <div>
      <h1 className="text-2xl font-extrabold">Customers</h1>
      <form className="mt-4 flex max-w-md gap-2"><input name="q" defaultValue={searchParams.q} placeholder="Search name, phone or email" aria-label="Search" className="input" /><button className="btn-dark">Search</button></form>
      {(users ?? []).length ? <div className="card mt-4 overflow-x-auto"><table className="w-full min-w-[640px] text-left text-sm">
        <thead className="border-b border-slate-200 text-xs uppercase tracking-wide text-muted"><tr>{['Name', 'Contact', 'Joined', 'Bookings', 'Completed spend'].map((h) => <th key={h} className="px-4 py-3 font-semibold">{h}</th>)}</tr></thead>
        <tbody className="divide-y divide-slate-100">{(users ?? []).map((u) => { const a = agg.get(u.id); return <tr key={u.id}><td className="px-4 py-3 font-semibold">{u.full_name || '—'}</td><td className="px-4 py-3">{u.email}<p className="text-xs text-muted">{u.phone}</p></td><td className="px-4 py-3">{fmtDate(u.created_at.slice(0, 10))}</td><td className="px-4 py-3">{a?.n ?? 0}</td><td className="px-4 py-3">{bdt(a?.spent ?? 0)}</td></tr>; })}</tbody></table></div>
        : <div className="mt-4"><Empty>No customers found.</Empty></div>}
      <p className="mt-3 text-xs text-muted">Customer data is read-only here. Customers manage their own details; booking history is under Bookings.</p>
    </div>
  );
}

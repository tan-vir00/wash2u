import { createClient } from '@/lib/supabase/server';
import { Flash } from '@/components/Flash';
import { Empty } from '@/components/ui';
import { fmtDateTime } from '@/lib/format';
import { updateInquiry } from '@/app/actions/admin';

export default async function CorporateAdmin({ searchParams }: { searchParams: { msg?: string; error?: string } }) {
  const db = createClient()!;
  const { data } = await db.from('corporate_inquiries').select('*').order('created_at', { ascending: false }).limit(100);
  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-extrabold">Corporate requests</h1><Flash {...searchParams} />
      {(data ?? []).length ? <ul className="space-y-3">{(data ?? []).map((c) => (
        <li key={c.id} className="card p-4 text-sm"><div className="flex flex-wrap items-center justify-between gap-2"><p className="font-bold text-navy">{c.company_name}</p><span className="text-xs text-muted">{fmtDateTime(c.created_at)}</span></div>
          <p className="mt-1">{c.contact_person} · <a className="text-teal" href={`tel:${c.phone}`}>{c.phone}</a>{c.email && <> · <a className="text-teal" href={`mailto:${c.email}`}>{c.email}</a></>}</p>
          <p className="text-muted">{c.address}</p><p className="mt-1">{c.vehicle_count} vehicles ({c.vehicle_categories.join(', ')}){c.frequency && ` · ${c.frequency}`}</p>{c.requirements && <p className="mt-1 text-muted">{c.requirements}</p>}
          <form action={updateInquiry} className="mt-3 flex flex-wrap items-end gap-2"><input type="hidden" name="id" value={c.id} />
            <select name="status" defaultValue={c.status} aria-label="Status" className="input max-w-[150px] !py-1.5">{['new', 'contacted', 'quoted', 'won', 'lost'].map((s) => <option key={s}>{s}</option>)}</select>
            <input name="admin_notes" defaultValue={c.admin_notes ?? ''} placeholder="Follow-up notes" className="input max-w-md !py-1.5" /><button className="btn-secondary btn-sm">Save</button></form></li>))}</ul>
        : <Empty>No corporate requests yet.</Empty>}
    </div>
  );
}

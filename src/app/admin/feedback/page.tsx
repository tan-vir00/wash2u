import { Star } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { Flash } from '@/components/Flash';
import { Empty } from '@/components/ui';
import { fmtDateTime } from '@/lib/format';
import { moderateReview } from '@/app/actions/admin';

export default async function Feedback({ searchParams }: { searchParams: { msg?: string; error?: string } }) {
  const db = createClient()!;
  const { data } = await db.from('reviews').select('id, rating, comment, status, admin_response, created_at, users(full_name), bookings(reference)').order('created_at', { ascending: false }).limit(100);
  const rows = data ?? [];
  const avg = rows.length ? rows.reduce((t, r) => t + r.rating, 0) / rows.length : 0;
  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-extrabold">Feedback</h1><Flash {...searchParams} />
      {rows.length > 0 && <p className="text-sm text-muted">{rows.length} review{rows.length > 1 ? 's' : ''} · average {avg.toFixed(1)} / 5</p>}
      {rows.length ? <ul className="space-y-3">{rows.map((r) => (
        <li key={r.id} className="card p-4 text-sm"><div className="flex flex-wrap items-center justify-between gap-2"><p className="flex items-center gap-1 text-amber-500">{Array.from({ length: r.rating }).map((_, i) => <Star key={i} size={14} fill="currentColor" />)}<span className="ml-2 font-semibold text-navy">{(r.users as unknown as { full_name: string })?.full_name}</span><span className="text-xs text-muted">· {(r.bookings as unknown as { reference: string })?.reference}</span></p><span className="text-xs text-muted">{fmtDateTime(r.created_at)} · {r.status}</span></div>
          <p className="mt-2">{r.comment || <span className="text-muted">No comment</span>}</p>
          <form action={moderateReview} className="mt-3 flex flex-wrap gap-2"><input type="hidden" name="id" value={r.id} /><input name="admin_response" defaultValue={r.admin_response ?? ''} placeholder="Public response (optional)" className="input max-w-md !py-1.5" /><button className="btn-secondary btn-sm">Save response</button></form>
          <form action={moderateReview} className="mt-2"><input type="hidden" name="id" value={r.id} /><input type="hidden" name="status" value={r.status === 'visible' ? 'hidden' : 'visible'} /><button className="text-xs font-semibold text-red-600">{r.status === 'visible' ? 'Hide from public site' : 'Show on public site'}</button></form></li>))}</ul>
        : <Empty>No feedback yet. Customers can rate completed bookings from their account.</Empty>}
    </div>
  );
}

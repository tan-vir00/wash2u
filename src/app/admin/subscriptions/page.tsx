import { createClient } from '@/lib/supabase/server';
import { Flash } from '@/components/Flash';
import { bdt, fmtDate } from '@/lib/format';
import { activateSubscription, cancelSubscription, savePlan } from '@/app/actions/admin';
import type { Plan, Service } from '@/lib/types';

function PlanForm({ p, services }: { p?: Plan; services: Pick<Service, 'id' | 'name'>[] }) {
  return (
    <form action={savePlan} className="mt-4 grid gap-3 text-sm sm:grid-cols-2">{p && <input type="hidden" name="id" value={p.id} />}
      <div><label className="label">Name</label><input name="name" defaultValue={p?.name} required className="input" /></div>
      <div><label className="label">Price (৳)</label><input name="price" type="number" min={0} defaultValue={p?.price ?? ''} required className="input" /></div>
      <div><label className="label">Number of washes</label><input name="wash_count" type="number" min={1} defaultValue={p?.wash_count ?? ''} required className="input" /></div>
      <div><label className="label">Validity (days, starts on activation)</label><input name="validity_days" type="number" min={1} defaultValue={p?.validity_days ?? ''} required className="input" /></div>
      <div className="sm:col-span-2"><label className="label">Package covered by each wash</label>
        <select name="service_id" defaultValue={p?.service_id ?? ''} required className="input"><option value="" disabled>Select a service</option>{services.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></div>
      <div className="sm:col-span-2"><label className="label">Description</label><input name="description" defaultValue={p?.description} className="input" /></div>
      <div className="sm:col-span-2"><label className="label">Included features (one per line)</label><textarea name="features" rows={3} defaultValue={p?.features.join('\n')} className="input" /></div>
      <div className="flex gap-4">{['car', 'motorcycle'].map((t) => <label key={t} className="flex items-center gap-2 capitalize"><input type="checkbox" name="vehicle_types" value={t} defaultChecked={p?.vehicle_types.includes(t as 'car')} className="accent-teal" />{t}</label>)}</div>
      <div className="flex gap-4"><label className="flex items-center gap-2"><input type="checkbox" name="priority_booking" defaultChecked={p?.priority_booking} className="accent-teal" />Priority booking</label><label className="flex items-center gap-2"><input type="checkbox" name="active" defaultChecked={p?.active ?? true} className="accent-teal" />Available</label></div>
      <div className="sm:col-span-2"><button className="btn-primary btn-sm">{p ? 'Save plan' : 'Create plan'}</button></div></form>
  );
}

export default async function AdminSubs({ searchParams }: { searchParams: { msg?: string; error?: string } }) {
  const db = createClient()!;
  const [{ data: plans }, { data: services }, { data: subs }] = await Promise.all([
    db.from('subscription_plans').select('*').order('sort_order').order('price'),
    db.from('services').select('id, name').order('name'),
    db.from('subscriptions').select('id, status, vehicle_type, washes_total, washes_used, starts_on, expires_on, price, created_at, users(full_name, phone), subscription_plans(name)').order('created_at', { ascending: false }).limit(100),
  ]);
  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-extrabold">Subscriptions</h1><Flash {...searchParams} />
      <section><h2 className="text-xl font-bold">Customer subscriptions</h2>
        {(subs ?? []).length ? <ul className="mt-3 space-y-3">{(subs ?? []).map((s) => { const u = s.users as unknown as { full_name: string; phone: string }; return (
          <li key={s.id} className="card p-4 text-sm"><div className="flex flex-wrap items-center justify-between gap-2"><p><strong>{u?.full_name}</strong> <span className="text-muted">{u?.phone}</span></p><span className="rounded-md bg-surface px-2 py-0.5 text-xs font-semibold capitalize">{s.status}</span></div>
            <p className="mt-1">{(s.subscription_plans as unknown as { name: string }).name} · <span className="capitalize">{s.vehicle_type}</span> · {bdt(s.price)} · {s.washes_total - s.washes_used}/{s.washes_total} left{s.expires_on && ` · until ${fmtDate(s.expires_on)}`}</p>
            <div className="mt-2 flex flex-wrap gap-3">
              {s.status === 'pending' && <form action={activateSubscription} className="flex items-center gap-2"><input type="hidden" name="id" value={s.id} /><label className="flex items-center gap-1 text-xs"><input type="checkbox" name="paid" className="accent-teal" />Payment received</label><button className="btn-primary btn-sm">Activate</button></form>}
              {['pending', 'active'].includes(s.status) && <form action={cancelSubscription}><input type="hidden" name="id" value={s.id} /><button className="btn-secondary btn-sm">Cancel</button></form>}</div></li>); })}</ul> : <p className="mt-3 text-sm text-muted">No subscription requests yet.</p>}</section>
      <section><h2 className="text-xl font-bold">Plans</h2>
        <div className="mt-3 space-y-3">{((plans ?? []) as Plan[]).map((p) => <details key={p.id} className="card p-4"><summary className="flex cursor-pointer justify-between gap-2 text-sm"><span className="font-semibold text-navy">{p.name}</span><span>{bdt(p.price)} · {p.wash_count} washes · {p.validity_days}d · {p.active ? 'Available' : 'Hidden'}</span></summary><PlanForm p={p} services={services ?? []} /></details>)}
          <details className="card p-4"><summary className="cursor-pointer font-semibold text-navy">+ New plan</summary>{(services ?? []).length ? <PlanForm services={services ?? []} /> : <p className="mt-3 text-sm text-muted">Create a service first.</p>}</details></div></section>
    </div>
  );
}

import { createClient } from '@/lib/supabase/server';
import { Flash } from '@/components/Flash';
import { bdt } from '@/lib/format';
import { deleteAddon, deleteService, saveAddon, saveService } from '@/app/actions/admin';
import type { Addon, Service } from '@/lib/types';

const VT = ({ v }: { v?: string[] }) => (
  <div className="flex gap-4 text-sm">{['car', 'motorcycle'].map((t) => <label key={t} className="flex items-center gap-2 capitalize"><input type="checkbox" name="vehicle_types" value={t} defaultChecked={v?.includes(t)} className="h-4 w-4 accent-teal" />{t}</label>)}</div>
);

function ServiceForm({ s }: { s?: Service }) {
  return (
    <form action={saveService} className="grid gap-3 sm:grid-cols-2">
      {s && <input type="hidden" name="id" value={s.id} />}
      <div><label className="label">Name</label><input name="name" defaultValue={s?.name} required className="input" /></div>
      <div><label className="label">Price (৳)</label><input name="price" type="number" min={0} step="1" defaultValue={s?.price ?? ''} required className="input" /></div>
      <div className="sm:col-span-2"><label className="label">Description</label><textarea name="description" rows={2} defaultValue={s?.description} className="input" /></div>
      <div className="sm:col-span-2"><label className="label">Included features (one per line)</label><textarea name="features" rows={4} defaultValue={s?.features.join('\n')} className="input" /></div>
      <div><label className="label">Duration (minutes)</label><input name="duration_minutes" type="number" min={1} defaultValue={s?.duration_minutes ?? 45} required className="input" /></div>
      <div><label className="label">Sort order</label><input name="sort_order" type="number" defaultValue={s?.sort_order ?? 0} className="input" /></div>
      <div><span className="label">Vehicle compatibility</span><VT v={s?.vehicle_types} /></div>
      <div><label className="label">Image (replaces current, max 3 MB)</label><input name="image" type="file" accept="image/*" className="text-sm" /></div>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="active" defaultChecked={s?.active ?? true} className="h-4 w-4 accent-teal" />Active (visible to customers)</label>
      <div className="flex gap-2 sm:col-span-2"><button className="btn-primary btn-sm">{s ? 'Save changes' : 'Create service'}</button></div>
    </form>
  );
}

export default async function AdminServices({ searchParams }: { searchParams: { msg?: string; error?: string } }) {
  const db = createClient()!;
  const [{ data: sv }, { data: ad }] = await Promise.all([db.from('services').select('*').order('sort_order').order('name'), db.from('service_addons').select('*').order('sort_order').order('name')]);
  const services = (sv ?? []) as Service[], addons = (ad ?? []) as Addon[];
  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-extrabold">Services</h1><Flash {...searchParams} />
      <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">Packages seeded with price ৳0 are inactive placeholders. Set a real price and tick Active to publish them.</p>
      <section className="space-y-3">
        {services.map((s) => (
          <details key={s.id} className="card p-4">
            <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-2 text-sm"><span className="font-semibold text-navy">{s.name} <span className="font-normal capitalize text-muted">· {s.vehicle_types.join(', ')}</span></span>
              <span>{bdt(s.price)} · <span className={s.active ? 'text-emerald-700' : 'text-slate-500'}>{s.active ? 'Active' : 'Inactive'}</span></span></summary>
            <div className="mt-4 border-t border-slate-100 pt-4"><ServiceForm s={s} />
              <form action={deleteService} className="mt-3"><input type="hidden" name="id" value={s.id} /><button className="text-xs font-semibold text-red-600">Delete service</button></form></div>
          </details>))}
      </section>
      <details className="card p-4"><summary className="cursor-pointer font-semibold text-navy">+ New service</summary><div className="mt-4"><ServiceForm /></div></details>

      <h2 className="pt-4 text-xl font-bold">Add-ons</h2>
      <section className="space-y-3">
        {addons.map((a) => (
          <details key={a.id} className="card p-4"><summary className="flex cursor-pointer justify-between gap-2 text-sm"><span className="font-semibold">{a.name}</span><span>{bdt(a.price)} · {a.active ? 'Active' : 'Inactive'}</span></summary>
            <AddonForm a={a} /><form action={deleteAddon} className="mt-2"><input type="hidden" name="id" value={a.id} /><button className="text-xs font-semibold text-red-600">Delete add-on</button></form></details>))}
        <details className="card p-4"><summary className="cursor-pointer font-semibold text-navy">+ New add-on</summary><AddonForm /></details>
      </section>
    </div>
  );
}

function AddonForm({ a }: { a?: Addon }) {
  return (
    <form action={saveAddon} className="mt-4 grid gap-3 sm:grid-cols-2">{a && <input type="hidden" name="id" value={a.id} />}
      <div><label className="label">Name</label><input name="name" defaultValue={a?.name} required className="input" /></div>
      <div><label className="label">Price (৳)</label><input name="price" type="number" min={0} defaultValue={a?.price ?? ''} required className="input" /></div>
      <div><label className="label">Extra minutes</label><input name="duration_minutes" type="number" min={0} defaultValue={a?.duration_minutes ?? 0} className="input" /></div>
      <div><span className="label">Vehicle compatibility</span><VT v={a?.vehicle_types} /></div>
      <div className="sm:col-span-2"><label className="label">Description</label><input name="description" defaultValue={a?.description} className="input" /></div>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="active" defaultChecked={a?.active ?? true} className="h-4 w-4 accent-teal" />Active</label>
      <div className="sm:col-span-2"><button className="btn-primary btn-sm">{a ? 'Save add-on' : 'Create add-on'}</button></div></form>
  );
}

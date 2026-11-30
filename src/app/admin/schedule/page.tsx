import { createClient } from '@/lib/supabase/server';
import { Flash } from '@/components/Flash';
import { fmtDate, fmtTime, todayDhaka } from '@/lib/format';
import { addSlots, blockDate, deleteArea, deleteSlot, saveArea, saveSettings, unblockDate, updateSlot } from '@/app/actions/admin';

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
type SettingsMap = Record<string, unknown>;

export default async function Schedule({ searchParams }: { searchParams: { msg?: string; error?: string } }) {
  const db = createClient()!;
  const [{ data: slots }, { data: blocked }, { data: areas }, { data: st }] = await Promise.all([
    db.from('appointment_slots').select('*').order('weekday').order('start_time'),
    db.from('blocked_dates').select('*').gte('date', todayDhaka()).order('date'),
    db.from('service_areas').select('*').order('name'),
    db.from('admin_settings').select('key, value'),
  ]);
  const S: SettingsMap = Object.fromEntries((st ?? []).map((r) => [r.key, r.value]));
  const txt = (k: string) => (typeof S[k] === 'string' ? (S[k] as string) : '');
  const num = (k: string, d: number) => (typeof S[k] === 'number' ? (S[k] as number) : d);
  return (
    <div className="space-y-10">
      <h1 className="text-2xl font-extrabold">Schedule & settings</h1><Flash {...searchParams} />

      <section><h2 className="text-xl font-bold">Working days & appointment slots</h2>
        <p className="mt-1 text-sm text-muted">A weekday with no active slot is a non-working day. Capacity is the number of bookings allowed in that slot.</p>
        <div className="mt-4 grid gap-3 md:grid-cols-2">{DAYS.map((d, i) => {
          const list = (slots ?? []).filter((s) => s.weekday === i);
          return (<div key={d} className="card p-4"><h3 className="font-semibold text-navy">{d} {list.every((s) => !s.active) && <span className="text-xs font-normal text-muted">· closed</span>}</h3>
            <ul className="mt-2 space-y-2">{list.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center gap-2 text-sm"><span className="w-36 font-medium">{fmtTime(s.start_time)} – {fmtTime(s.end_time)}</span>
                <form action={updateSlot} className="flex items-center gap-2"><input type="hidden" name="id" value={s.id} />
                  <input name="capacity" type="number" min={0} defaultValue={s.capacity} aria-label="Capacity" className="input !w-16 !py-1" />
                  <label className="flex items-center gap-1 text-xs"><input type="checkbox" name="active" defaultChecked={s.active} className="accent-teal" />Active</label><button className="btn-secondary btn-sm">Save</button></form>
                <form action={deleteSlot}><input type="hidden" name="id" value={s.id} /><button className="text-xs font-semibold text-red-600">Delete</button></form></li>))}
              {!list.length && <li className="text-xs text-muted">No slots</li>}</ul></div>);
        })}</div>
        <form action={addSlots} className="card mt-4 grid gap-3 p-4 text-sm sm:grid-cols-4"><fieldset className="sm:col-span-4"><legend className="label">Add slot to days</legend>
          <div className="flex flex-wrap gap-3">{DAYS.map((d, i) => <label key={d} className="flex items-center gap-1.5"><input type="checkbox" name="weekday" value={i} className="accent-teal" />{d.slice(0, 3)}</label>)}</div></fieldset>
          <div><label className="label">Start</label><input type="time" name="start_time" required className="input" /></div><div><label className="label">End</label><input type="time" name="end_time" required className="input" /></div>
          <div><label className="label">Capacity</label><input type="number" name="capacity" min={0} defaultValue={2} className="input" /></div><div className="flex items-end"><button className="btn-primary btn-sm">Add slots</button></div></form>
      </section>

      <section><h2 className="text-xl font-bold">Blocked dates</h2>
        <form action={blockDate} className="mt-3 flex flex-wrap items-end gap-2"><input type="date" name="date" min={todayDhaka()} required className="input max-w-[180px]" aria-label="Date" /><input name="reason" placeholder="Reason (optional)" className="input max-w-xs" /><button className="btn-dark btn-sm">Block date</button></form>
        <ul className="mt-3 flex flex-wrap gap-2">{(blocked ?? []).map((b) => <li key={b.date} className="card flex items-center gap-2 px-3 py-1.5 text-sm">{fmtDate(b.date)}{b.reason && <span className="text-muted">· {b.reason}</span>}<form action={unblockDate}><input type="hidden" name="date" value={b.date} /><button className="text-xs font-semibold text-red-600">Remove</button></form></li>)}{!(blocked ?? []).length && <li className="text-sm text-muted">No upcoming blocked dates.</li>}</ul>
      </section>

      <section><h2 className="text-xl font-bold">Service areas (Sylhet)</h2><p className="mt-1 text-sm text-muted">Customers can only book active areas. New areas are active immediately.</p>
        <ul className="mt-3 grid gap-2 sm:grid-cols-2">{(areas ?? []).map((a) => (
          <li key={a.id} className="card flex items-center justify-between gap-2 p-3 text-sm"><span className="font-semibold">{a.name}</span>
            <span className="flex items-center gap-3"><form action={saveArea} className="flex items-center gap-2"><input type="hidden" name="id" value={a.id} /><label className="flex items-center gap-1 text-xs"><input type="checkbox" name="active" defaultChecked={a.active} className="accent-teal" />Active</label><button className="btn-secondary btn-sm">Save</button></form>
              <form action={deleteArea}><input type="hidden" name="id" value={a.id} /><button className="text-xs font-semibold text-red-600">Delete</button></form></span></li>))}</ul>
        <form action={saveArea} className="mt-3 flex gap-2"><input name="name" placeholder="New area name" aria-label="Area name" className="input max-w-xs" /><button className="btn-dark btn-sm">Add area</button></form>
      </section>

      <section><h2 className="text-xl font-bold">Business settings</h2>
        <form action={saveSettings} className="card mt-3 grid gap-4 p-5 text-sm sm:grid-cols-2">
          <label className="flex items-center gap-2 sm:col-span-2"><input type="checkbox" name="cod_enabled" defaultChecked={S.cod_enabled === true} className="h-4 w-4 accent-teal" />Enable Cash on Service (bookings are disabled when no payment method is enabled)</label>
          <div><label className="label">Platform commission (%)</label><input name="commission_percent" type="number" min={0} max={100} step="0.5" defaultValue={Math.round(num('commission_rate', 0.2) * 1000) / 10} className="input" /><p className="mt-1 text-xs text-muted">Admin only. Never shown to customers.</p></div>
          <div><label className="label">Max bookings per day (0 = no limit)</label><input name="max_daily_bookings" type="number" min={0} defaultValue={num('max_daily_bookings', 0)} className="input" /></div>
          <div><label className="label">Minimum notice (minutes)</label><input name="min_lead_minutes" type="number" min={0} defaultValue={num('min_lead_minutes', 60)} className="input" /></div>
          <div><label className="label">Booking window (days ahead)</label><input name="booking_window_days" type="number" min={1} defaultValue={num('booking_window_days', 30)} className="input" /></div>
          <div><label className="label">Customer cancellation cut-off (hours before)</label><input name="cancel_cutoff_hours" type="number" min={0} defaultValue={num('cancel_cutoff_hours', 2)} className="input" /></div>
          <div><label className="label">Support phone</label><input name="support_phone" defaultValue={txt('support_phone')} className="input" /></div>
          <div><label className="label">Support email</label><input name="support_email" type="email" defaultValue={txt('support_email')} className="input" /></div>
          <div><label className="label">WhatsApp number (with country code)</label><input name="whatsapp_number" defaultValue={txt('whatsapp_number')} className="input" /></div>
          <div><label className="label">Facebook page URL</label><input name="facebook_url" defaultValue={txt('facebook_url')} className="input" /></div>
          <div className="sm:col-span-2"><label className="label">Business address (shown publicly only if filled)</label><input name="business_address" defaultValue={txt('business_address')} className="input" /></div>
          <div className="sm:col-span-2"><label className="label">Business hours text</label><input name="business_hours_text" defaultValue={txt('business_hours_text')} className="input" /></div>
          <div className="sm:col-span-2"><label className="label">Hero image URL (optional, uploaded image or photo you own)</label><input name="hero_image_url" defaultValue={txt('hero_image_url')} className="input" /></div>
          <div className="sm:col-span-2"><button className="btn-primary">Save settings</button></div></form>
      </section>
    </div>
  );
}

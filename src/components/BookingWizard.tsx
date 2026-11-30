'use client';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { Bike, Car, Check, ChevronLeft } from 'lucide-react';
import type { Addon, Area, Service, Slot, VehicleType } from '@/lib/types';
import { bdt, fmtDate, slotLabel } from '@/lib/format';

export interface ActiveSub { id: string; plan_name: string; service_id: string; vehicle_type: VehicleType; left: number; expires_on: string }
export interface Prefill {
  name: string; phone: string; email: string;
  vehicles: { id: string; type: VehicleType; brand: string | null; model: string | null; registration_no: string | null }[];
  addresses: { id: string; label: string; kind: 'home' | 'office' | 'other'; address: string; area_id: string | null; map_link: string | null }[];
  subs: ActiveSub[];
}
interface Props { services: Service[]; addons: Addon[]; areas: Area[]; codEnabled: boolean; signedIn: boolean; prefill: Prefill; initial: { vehicle?: VehicleType; service?: string; area?: string } }
type Day = { day: string; open_slots: number };

const STEPS = ['Vehicle', 'Service', 'Location', 'Schedule', 'Summary'];

export function BookingWizard({ services, addons, areas, codEnabled, signedIn, prefill, initial }: Props) {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [vehicle, setVehicle] = useState<VehicleType | ''>(initial.vehicle ?? '');
  const [brand, setBrand] = useState(''); const [model, setModel] = useState(''); const [reg, setReg] = useState('');
  const [serviceId, setServiceId] = useState(initial.service ?? '');
  const [addonIds, setAddonIds] = useState<string[]>([]);
  const [subId, setSubId] = useState('');
  const [name, setName] = useState(prefill.name); const [phone, setPhone] = useState(prefill.phone); const [email, setEmail] = useState(prefill.email);
  const [kind, setKind] = useState<'home' | 'office' | 'other'>('home');
  const [address, setAddress] = useState(''); const [areaId, setAreaId] = useState(initial.area ?? ''); const [mapLink, setMapLink] = useState(''); const [notes, setNotes] = useState('');
  const [days, setDays] = useState<Day[] | null>(null); const [date, setDate] = useState('');
  const [slots, setSlots] = useState<Slot[] | null>(null); const [slotId, setSlotId] = useState(''); const [altId, setAltId] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false); const [serverError, setServerError] = useState('');

  // validate preselected service against vehicle
  useEffect(() => {
    if (initial.service && !vehicle) { const s = services.find((x) => x.id === initial.service); if (s) setVehicle(s.vehicle_types[0]); }
  }, [initial.service, vehicle, services]);

  const compatible = useMemo(() => services.filter((s) => vehicle && s.vehicle_types.includes(vehicle)), [services, vehicle]);
  const compatibleAddons = useMemo(() => addons.filter((a) => vehicle && a.vehicle_types.includes(vehicle)), [addons, vehicle]);
  const subs = prefill.subs.filter((s) => s.vehicle_type === vehicle && s.left > 0);
  const sub = subs.find((s) => s.id === subId);
  const service = services.find((s) => s.id === (sub ? sub.service_id : serviceId));
  const chosenAddons = compatibleAddons.filter((a) => addonIds.includes(a.id));
  const subtotal = (service?.price ?? 0) + chosenAddons.reduce((t, a) => t + a.price, 0);
  const discount = sub && service ? service.price : 0;
  const total = subtotal - discount;
  const area = areas.find((a) => a.id === areaId);
  const slot = slots?.find((s) => s.slot_id === slotId);
  const altSlot = slots?.find((s) => s.slot_id === altId);
  const duration = (service?.duration_minutes ?? 0) + chosenAddons.reduce((t, a) => t + a.duration_minutes, 0);

  useEffect(() => {
    if (step !== 4 || days) return;
    fetch('/api/availability?days=21').then((r) => r.json()).then((j) => setDays(j.days ?? [])).catch(() => setDays([]));
  }, [step, days]);
  useEffect(() => {
    if (!date) return;
    setSlots(null); setSlotId(''); setAltId('');
    fetch(`/api/availability?date=${date}`).then((r) => r.json()).then((j) => setSlots(j.slots ?? [])).catch(() => setSlots([]));
  }, [date]);

  const next = () => {
    const e: Record<string, string> = {};
    if (step === 1 && !vehicle) e.vehicle = 'Select a vehicle type';
    if (step === 2 && !service) e.service = 'Select a service';
    if (step === 3) {
      if (name.trim().length < 2) e.name = 'Enter your name';
      if (!/^(\+?88)?01[3-9]\d{8}$/.test(phone.replace(/[\s-]/g, ''))) e.phone = 'Enter a valid Bangladesh mobile number (e.g. 017XXXXXXXX)';
      if (address.trim().length < 5) e.address = 'Enter the full service address';
      if (!areaId) e.area = 'Select your area';
      if (mapLink && !/^https?:\/\//i.test(mapLink)) e.map = 'Enter a valid link starting with https://';
    }
    if (step === 4) { if (!date) e.date = 'Choose a date'; else if (!slotId) e.slot = 'Choose a time slot'; }
    setErrors(e);
    if (!Object.keys(e).length) setStep(step + 1);
  };

  const submit = async () => {
    setSubmitting(true); setServerError('');
    const res = await fetch('/api/bookings', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        vehicle_type: vehicle, vehicle_brand: brand, vehicle_model: model, registration_no: reg,
        service_id: sub ? undefined : serviceId, subscription_id: sub?.id, addon_ids: addonIds,
        customer_name: name, customer_phone: phone, customer_email: email, location_kind: kind, address, area_id: areaId,
        map_link: mapLink, instructions: notes, service_date: date, slot_id: slotId, alt_slot_id: altId || undefined, payment_method: 'cash_on_service',
      }),
    }).catch(() => null);
    setSubmitting(false);
    if (!res) { setServerError('Network error. Your booking was not placed. Please try again.'); return; }
    const j = await res.json().catch(() => ({}));
    if (!res.ok) {
      setServerError(j.error ?? 'Could not place the booking.');
      if (res.status === 409) { setDays(null); setSlots(null); setSlotId(''); setDate(''); } // availability changed: re-pick
      return;
    }
    router.push(`/booking/confirmation?ref=${encodeURIComponent(j.reference)}`);
  };

  const Err = ({ k }: { k: string }) => errors[k] ? <p role="alert" className="mt-1.5 text-xs text-red-600">{errors[k]}</p> : null;
  const toggleAddon = (id: string) => setAddonIds((l) => (l.includes(id) ? l.filter((x) => x !== id) : [...l, id]));

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_340px]">
      <div>
        <ol className="mb-6 flex items-center gap-1 overflow-x-auto text-xs font-semibold" aria-label="Progress">
          {STEPS.map((s, i) => (
            <li key={s} className="flex items-center gap-1" aria-current={step === i + 1 ? 'step' : undefined}>
              <span className={`flex h-6 w-6 items-center justify-center rounded-full ${step > i + 1 ? 'bg-teal text-white' : step === i + 1 ? 'bg-navy text-white' : 'bg-slate-200 text-slate-500'}`}>{step > i + 1 ? <Check size={13} /> : i + 1}</span>
              <span className={`mr-2 ${step === i + 1 ? 'text-navy' : 'text-slate-400'}`}>{s}</span>
            </li>
          ))}
        </ol>

        <div className="card p-5 sm:p-7">
          {step === 1 && (
            <section aria-labelledby="s1">
              <h2 id="s1" className="text-xl font-bold">What are we cleaning?</h2>
              {prefill.vehicles.length > 0 && (
                <div className="mt-4"><label className="label" htmlFor="sv">Saved vehicle</label>
                  <select id="sv" className="input" defaultValue="" onChange={(e) => { const v = prefill.vehicles.find((x) => x.id === e.target.value); if (v) { setVehicle(v.type); setBrand(v.brand ?? ''); setModel(v.model ?? ''); setReg(v.registration_no ?? ''); setServiceId(''); } }}>
                    <option value="">Choose a saved vehicle…</option>{prefill.vehicles.map((v) => <option key={v.id} value={v.id}>{[v.type, v.brand, v.model, v.registration_no].filter(Boolean).join(' · ')}</option>)}
                  </select></div>)}
              <div className="mt-4 grid grid-cols-2 gap-3" role="radiogroup" aria-label="Vehicle type">
                {([['car', Car, 'Car'], ['motorcycle', Bike, 'Motorcycle']] as const).map(([v, I, l]) => (
                  <button key={v} type="button" role="radio" aria-checked={vehicle === v} onClick={() => { setVehicle(v); if (v !== vehicle) { setServiceId(''); setAddonIds([]); setSubId(''); } }}
                    className={`flex flex-col items-center gap-2 rounded-2xl border-2 p-6 font-semibold transition ${vehicle === v ? 'border-teal bg-teal-50 text-teal-600' : 'border-slate-200 hover:border-slate-300'}`}><I size={34} strokeWidth={1.5} />{l}</button>
                ))}
              </div><Err k="vehicle" />
              <div className="mt-5 grid gap-4 sm:grid-cols-3">
                <div><label className="label" htmlFor="vb">Brand (optional)</label><input id="vb" className="input" value={brand} onChange={(e) => setBrand(e.target.value)} /></div>
                <div><label className="label" htmlFor="vm">Model (optional)</label><input id="vm" className="input" value={model} onChange={(e) => setModel(e.target.value)} /></div>
                <div><label className="label" htmlFor="vr">Registration no. (optional)</label><input id="vr" className="input" value={reg} onChange={(e) => setReg(e.target.value)} /></div>
              </div>
            </section>
          )}

          {step === 2 && (
            <section aria-labelledby="s2">
              <h2 id="s2" className="text-xl font-bold">Choose a package</h2>
              {subs.length > 0 && (
                <div className="mt-4 rounded-xl border border-teal/30 bg-teal-50 p-4 text-sm">
                  <p className="font-semibold text-navy">You have an active subscription</p>
                  {subs.map((s) => (
                    <label key={s.id} className="mt-2 flex items-start gap-2"><input type="radio" name="sub" className="mt-1 accent-teal" checked={subId === s.id} onChange={() => setSubId(s.id)} />
                      <span>Use <strong>{s.plan_name}</strong>: {s.left} wash{s.left > 1 ? 'es' : ''} left, valid until {fmtDate(s.expires_on)}</span></label>))}
                  <label className="mt-2 flex items-center gap-2"><input type="radio" name="sub" className="accent-teal" checked={!subId} onChange={() => setSubId('')} />Pay for this wash instead</label>
                </div>)}
              {!sub && (compatible.length ? (
                <div className="mt-4 grid gap-3" role="radiogroup" aria-label="Service">
                  {compatible.map((s) => (
                    <button key={s.id} type="button" role="radio" aria-checked={serviceId === s.id} onClick={() => setServiceId(s.id)}
                      className={`rounded-2xl border-2 p-4 text-left transition ${serviceId === s.id ? 'border-teal bg-teal-50/50' : 'border-slate-200 hover:border-slate-300'}`}>
                      <div className="flex items-start justify-between gap-3"><div><p className="font-bold text-navy">{s.name}</p><p className="mt-0.5 text-sm text-muted">{s.description}</p></div><p className="shrink-0 font-heading text-lg font-extrabold">{bdt(s.price)}</p></div>
                      <p className="mt-2 text-xs text-muted">About {s.duration_minutes} min · {s.features.join(' · ')}</p>
                    </button>))}
                </div>) : <p className="mt-4 rounded-xl bg-surface p-4 text-sm text-muted">No packages are available for this vehicle yet.</p>)}
              {sub && service && <p className="mt-4 rounded-xl bg-surface p-4 text-sm">Your plan covers <strong>{service.name}</strong>.</p>}
              <Err k="service" />
              {compatibleAddons.length > 0 && (<fieldset className="mt-6"><legend className="label">Additional services</legend>
                <div className="grid gap-2">{compatibleAddons.map((a) => (
                  <label key={a.id} className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-slate-200 p-3 text-sm hover:bg-surface">
                    <span className="flex items-center gap-3"><input type="checkbox" className="h-4 w-4 accent-teal" checked={addonIds.includes(a.id)} onChange={() => toggleAddon(a.id)} />{a.name}</span><span className="font-semibold">+{bdt(a.price)}</span></label>))}</div></fieldset>)}
            </section>
          )}

          {step === 3 && (
            <section aria-labelledby="s3">
              <h2 id="s3" className="text-xl font-bold">Where should we come?</h2>
              {signedIn && prefill.addresses.length > 0 && (
                <div className="mt-4"><label className="label" htmlFor="sa">Saved address</label>
                  <select id="sa" className="input" defaultValue="" onChange={(e) => { const a = prefill.addresses.find((x) => x.id === e.target.value); if (a) { setKind(a.kind); setAddress(a.address); setAreaId(a.area_id ?? ''); setMapLink(a.map_link ?? ''); } }}>
                    <option value="">Choose a saved address…</option>{prefill.addresses.map((a) => <option key={a.id} value={a.id}>{a.label}</option>)}</select></div>)}
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <div><label className="label" htmlFor="n">Your name</label><input id="n" className="input" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} /><Err k="name" /></div>
                <div><label className="label" htmlFor="p">Phone number</label><input id="p" className="input" inputMode="tel" autoComplete="tel" placeholder="01XXXXXXXXX" value={phone} onChange={(e) => setPhone(e.target.value)} /><Err k="phone" /></div>
                <div className="sm:col-span-2"><label className="label" htmlFor="em">Email (optional)</label><input id="em" type="email" className="input" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} /></div>
              </div>
              <fieldset className="mt-5"><legend className="label">Location type</legend>
                <div className="flex gap-2">{(['home', 'office', 'other'] as const).map((k) => (
                  <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(k)} className={`rounded-xl border px-4 py-2 text-sm font-semibold capitalize ${kind === k ? 'border-teal bg-teal-50 text-teal-600' : 'border-slate-300'}`}>{k}</button>))}</div></fieldset>
              <div className="mt-4"><label className="label" htmlFor="ar">Area</label>
                <select id="ar" className="input" value={areaId} onChange={(e) => setAreaId(e.target.value)}>
                  <option value="">{areas.length ? 'Select area' : 'No service areas are active yet'}</option>{areas.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select>
                <p className="mt-1 text-xs text-muted">We only serve the areas listed here.</p><Err k="area" /></div>
              <div className="mt-4"><label className="label" htmlFor="ad">Service address</label><textarea id="ad" rows={3} className="input" autoComplete="street-address" placeholder="House/building, road, landmark" value={address} onChange={(e) => setAddress(e.target.value)} /><Err k="address" /></div>
              <div className="mt-4"><label className="label" htmlFor="ml">Google Maps location link (optional)</label><input id="ml" className="input" inputMode="url" placeholder="https://maps.google.com/…" value={mapLink} onChange={(e) => setMapLink(e.target.value)} />
                <p className="mt-1 text-xs text-muted">In Google Maps, tap Share and paste the link. This helps our cleaner find you.</p><Err k="map" /></div>
              <div className="mt-4"><label className="label" htmlFor="no">Additional instructions (optional)</label><textarea id="no" rows={2} className="input" value={notes} onChange={(e) => setNotes(e.target.value)} /></div>
            </section>
          )}

          {step === 4 && (
            <section aria-labelledby="s4">
              <h2 id="s4" className="text-xl font-bold">Pick a date and time</h2>
              {!days ? <p className="mt-4 text-sm text-muted">Loading availability…</p> : days.every((d) => d.open_slots === 0) ? (
                <p className="mt-4 rounded-xl bg-amber-50 p-4 text-sm text-amber-900">No appointment slots are open right now. Please check back soon or contact us.</p>
              ) : (
                <div className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-7" role="radiogroup" aria-label="Date">
                  {days.map((d) => {
                    const dt = new Date(`${d.day}T00:00:00`), off = d.open_slots === 0;
                    return (<button key={d.day} type="button" role="radio" aria-checked={date === d.day} disabled={off} onClick={() => setDate(d.day)}
                      className={`rounded-xl border p-2.5 text-center text-xs transition ${date === d.day ? 'border-teal bg-teal text-white' : off ? 'cursor-not-allowed border-slate-100 bg-slate-50 text-slate-300 line-through' : 'border-slate-300 hover:border-teal'}`}>
                      <span className="block font-semibold">{dt.toLocaleDateString('en-GB', { weekday: 'short' })}</span><span className="block text-base font-bold">{dt.getDate()}</span><span className="block">{dt.toLocaleDateString('en-GB', { month: 'short' })}</span></button>);
                  })}
                </div>)}
              <Err k="date" />
              {date && (<div className="mt-6"><h3 className="text-sm font-bold">Available time slots · {fmtDate(date)}</h3>
                {!slots ? <p className="mt-2 text-sm text-muted">Loading…</p> : (
                  <div className="mt-3 grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label="Time slot">
                    {slots.map((s) => (<button key={s.slot_id} type="button" role="radio" aria-checked={slotId === s.slot_id} disabled={!s.available} onClick={() => { setSlotId(s.slot_id); if (altId === s.slot_id) setAltId(''); }}
                      className={`rounded-xl border px-4 py-3 text-left text-sm transition ${slotId === s.slot_id ? 'border-teal bg-teal-50 text-teal-600' : s.available ? 'border-slate-300 hover:border-teal' : 'cursor-not-allowed border-slate-100 bg-slate-50 text-slate-300'}`}>
                      <span className="font-semibold">{slotLabel(s)}</span><span className="ml-2 text-xs">{s.available ? `${s.remaining} left` : 'Full / unavailable'}</span></button>))}
                  </div>)}
                <Err k="slot" />
                {slotId && slots && slots.filter((s) => s.available && s.slot_id !== slotId).length > 0 && (
                  <div className="mt-4"><label className="label" htmlFor="alt">Alternative time slot (optional)</label>
                    <select id="alt" className="input" value={altId} onChange={(e) => setAltId(e.target.value)}><option value="">None</option>
                      {slots.filter((s) => s.available && s.slot_id !== slotId).map((s) => <option key={s.slot_id} value={s.slot_id}>{slotLabel(s)}</option>)}</select>
                    <p className="mt-1 text-xs text-muted">We may offer this time if your first choice cannot be met. It is not reserved.</p></div>)}
              </div>)}
            </section>
          )}

          {step === 5 && (
            <section aria-labelledby="s5">
              <h2 id="s5" className="text-xl font-bold">Review and confirm</h2>
              <dl className="mt-4 grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
                {[['Vehicle', [vehicle, brand, model, reg].filter(Boolean).join(' · ')], ['Package', service?.name], ['Add-ons', chosenAddons.map((a) => a.name).join(', ') || 'None'],
                  ['Location', `${kind[0].toUpperCase()}${kind.slice(1)} · ${area?.name}`], ['Address', address], ['Date', date && fmtDate(date)], ['Time', slot && slotLabel(slot)],
                  ...(altSlot ? [['Alternative time', slotLabel(altSlot)]] : []), ['Name', name], ['Phone', phone]].map(([k, v]) => (
                  <div key={k as string}><dt className="text-xs font-semibold uppercase tracking-wide text-muted">{k}</dt><dd className="mt-0.5 font-medium capitalize-none">{v as string}</dd></div>))}
              </dl>
              <div className="mt-6 rounded-xl bg-surface p-4 text-sm">
                <p className="font-bold text-navy">Payment</p>
                {codEnabled ? <p className="mt-1">Cash on service: pay the cleaner after the wash. Online payment is not available yet.</p>
                  : <p className="mt-1 text-red-700">Booking is temporarily unavailable: no payment method is enabled. Please contact us.</p>}
              </div>
              {!signedIn && <p className="mt-3 text-xs text-muted">Booking as a guest. <a className="font-semibold text-teal underline" href="/login?next=/book">Sign in</a> to track bookings and save details.</p>}
              {serverError && <p role="alert" className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{serverError}</p>}
            </section>
          )}

          <div className="mt-7 flex items-center justify-between gap-3">
            {step > 1 ? <button type="button" onClick={() => { setErrors({}); setStep(step - 1); }} className="btn-secondary"><ChevronLeft size={16} />Back</button> : <span />}
            {step < 5 ? <button type="button" onClick={next} className="btn-primary">Continue</button>
              : <button type="button" onClick={submit} disabled={submitting || !codEnabled} className="btn-primary">{submitting ? 'Placing booking…' : 'Place booking request'}</button>}
          </div>
        </div>
      </div>

      <aside className="h-fit lg:sticky lg:top-24" aria-label="Price summary">
        <div className="card p-5">
          <h2 className="text-base font-bold">Your booking</h2>
          {service ? (<>
            <ul className="mt-3 space-y-2 text-sm">
              <li className="flex justify-between gap-3"><span>{service.name}</span><span className="font-semibold">{bdt(service.price)}</span></li>
              {chosenAddons.map((a) => <li key={a.id} className="flex justify-between gap-3 text-muted"><span>{a.name}</span><span>{bdt(a.price)}</span></li>)}
              {discount > 0 && <li className="flex justify-between gap-3 text-teal-600"><span>Subscription wash</span><span>−{bdt(discount)}</span></li>}
            </ul>
            <div className="mt-4 flex items-baseline justify-between border-t border-slate-200 pt-4"><span className="text-sm font-semibold">Total payable</span><span className="font-heading text-2xl font-extrabold text-navy">{bdt(total)}</span></div>
            <p className="mt-2 text-xs text-muted">Estimated duration ~{duration} min. Final amount is confirmed by the system when you submit.</p>
          </>) : <p className="mt-3 text-sm text-muted">Select a package to see the price.</p>}
        </div>
      </aside>
    </div>
  );
}

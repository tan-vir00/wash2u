'use client';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import type { Area, Service, VehicleType } from '@/lib/types';

export function BookingWidget({ services, areas }: { services: Service[]; areas: Area[] }) {
  const router = useRouter();
  const [vehicle, setVehicle] = useState<VehicleType>('car');
  const compatible = useMemo(() => services.filter((s) => s.vehicle_types.includes(vehicle)), [services, vehicle]);
  const [service, setService] = useState('');
  const [area, setArea] = useState('');
  const go = (e: React.FormEvent) => {
    e.preventDefault();
    const p = new URLSearchParams({ vehicle });
    if (service) p.set('service', service);
    if (area) p.set('area', area);
    router.push(`/book?${p}`);
  };
  return (
    <form onSubmit={go} className="card p-5 sm:p-6" aria-label="Quick booking">
      <h2 className="text-lg font-bold">Book a wash</h2>
      <div className="mt-4 grid grid-cols-2 gap-2" role="radiogroup" aria-label="Vehicle">
        {(['car', 'motorcycle'] as const).map((v) => (
          <button key={v} type="button" role="radio" aria-checked={vehicle === v} onClick={() => { setVehicle(v); setService(''); }}
            className={`rounded-xl border px-3 py-2.5 text-sm font-semibold capitalize transition ${vehicle === v ? 'border-teal bg-teal-50 text-teal-600' : 'border-slate-300 text-ink hover:bg-surface'}`}>{v}</button>
        ))}
      </div>
      <label className="label mt-4" htmlFor="w-service">Service</label>
      <select id="w-service" className="input" value={service} onChange={(e) => setService(e.target.value)}>
        <option value="">{compatible.length ? 'Choose a service' : 'No services available yet'}</option>
        {compatible.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
      </select>
      <label className="label mt-4" htmlFor="w-area">Location</label>
      <select id="w-area" className="input" value={area} onChange={(e) => setArea(e.target.value)}>
        <option value="">{areas.length ? 'Select your area in Sylhet' : 'Service areas coming soon'}</option>
        {areas.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
      </select>
      <button className="btn-primary mt-5 w-full">Book Now</button>
    </form>
  );
}

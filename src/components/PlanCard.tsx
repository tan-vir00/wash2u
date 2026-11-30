'use client';
import { useState } from 'react';
import { Check } from 'lucide-react';
import { ActionForm, Submit } from './Form';
import { purchasePlan } from '@/app/actions/subscriptions';
import { bdt } from '@/lib/format';
import type { Plan } from '@/lib/types';

export function PlanCard({ plan }: { plan: Plan }) {
  const [vehicle, setVehicle] = useState(plan.vehicle_types[0]);
  return (
    <article className="card flex flex-col p-6">
      <h3 className="text-lg font-bold">{plan.name}</h3>
      <p className="mt-1 text-sm text-muted">{plan.description}</p>
      <p className="mt-4 font-heading text-4xl font-extrabold text-navy">{bdt(plan.price)}</p>
      <p className="text-xs text-muted">{plan.wash_count} wash{plan.wash_count > 1 ? 'es' : ''} · valid {plan.validity_days} days</p>
      <ul className="mt-5 flex-1 space-y-2 text-sm">
        {plan.features.map((f) => <li key={f} className="flex gap-2"><Check size={16} className="mt-0.5 shrink-0 text-teal" />{f}</li>)}
        {plan.priority_booking && <li className="flex gap-2"><Check size={16} className="mt-0.5 shrink-0 text-teal" />Priority booking</li>}
      </ul>
      <ActionForm action={purchasePlan} className="mt-6">
        <input type="hidden" name="plan" value={plan.id} />
        <label className="label" htmlFor={`v-${plan.id}`}>Vehicle</label>
        <select id={`v-${plan.id}`} name="vehicle" className="input capitalize" value={vehicle} onChange={(e) => setVehicle(e.target.value as Plan['vehicle_types'][number])}>
          {plan.vehicle_types.map((v) => <option key={v} value={v}>{v}</option>)}
        </select>
        <Submit className="btn-primary mt-4 w-full" pendingText="Requesting…">Request this plan</Submit>
      </ActionForm>
    </article>
  );
}

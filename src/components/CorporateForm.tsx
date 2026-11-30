'use client';
import { ActionForm, FieldError, Submit } from './Form';
import { submitCorporate } from '@/app/actions/corporate';

export function CorporateForm() {
  return (
    <ActionForm action={submitCorporate} className="card grid gap-5 p-6 sm:grid-cols-2 sm:p-8">
      {(s) => (<>
        <div className="hidden" aria-hidden="true"><label>Website<input name="website" tabIndex={-1} autoComplete="off" /></label></div>
        {[['company_name', 'Company name', 'text'], ['contact_person', 'Contact person', 'text'], ['phone', 'Phone number', 'tel'], ['email', 'Email (optional)', 'email']].map(([n, l, t]) => (
          <div key={n}><label className="label" htmlFor={n}>{l}</label><input id={n} name={n} type={t} className="input" autoComplete={n === 'phone' ? 'tel' : n === 'email' ? 'email' : 'off'} /><FieldError s={s} name={n} /></div>
        ))}
        <div className="sm:col-span-2"><label className="label" htmlFor="address">Business address</label><input id="address" name="address" className="input" /><FieldError s={s} name="address" /></div>
        <div><label className="label" htmlFor="vehicle_count">Number of vehicles</label><input id="vehicle_count" name="vehicle_count" type="number" min={1} className="input" /><FieldError s={s} name="vehicle_count" /></div>
        <div><label className="label" htmlFor="frequency">Preferred service frequency</label>
          <select id="frequency" name="frequency" className="input" defaultValue=""><option value="">Select</option><option>Daily</option><option>Weekly</option><option>Fortnightly</option><option>Monthly</option><option>One-time</option></select></div>
        <fieldset className="sm:col-span-2"><legend className="label">Vehicle categories</legend>
          <div className="flex flex-wrap gap-4 text-sm">{[['car', 'Cars'], ['motorcycle', 'Motorcycles'], ['other', 'Other']].map(([v, l]) => <label key={v} className="flex items-center gap-2"><input type="checkbox" name="vehicle_categories" value={v} className="h-4 w-4 accent-teal" />{l}</label>)}</div>
          <FieldError s={s} name="vehicle_categories" /></fieldset>
        <div className="sm:col-span-2"><label className="label" htmlFor="requirements">Special requirements</label><textarea id="requirements" name="requirements" rows={4} className="input" /></div>
        <div className="sm:col-span-2"><Submit pendingText="Sending…">Request a Corporate Quote</Submit></div>
      </>)}
    </ActionForm>
  );
}

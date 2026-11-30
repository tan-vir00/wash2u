import type { Metadata } from 'next';
import { getServices, getAddons, getAreas, getSettings, getSessionUser, getCatalogProblem } from '@/lib/data';
import { createClient } from '@/lib/supabase/server';
import { BookingWizard, type Prefill } from '@/components/BookingWizard';
import { ConfigNotice, CatalogProblem, PageHero } from '@/components/ui';
import { todayDhaka } from '@/lib/format';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: 'Book a Car or Bike Wash in Sylhet',
  description: 'Book a doorstep car wash or bike wash in Sylhet in a few steps. Choose your package, location and time.',
  alternates: { canonical: '/book' },
};

export default async function BookPage({ searchParams }: { searchParams: { vehicle?: string; service?: string; area?: string } }) {
  const [services, addons, areas, settings, user] = await Promise.all([getServices(), getAddons(), getAreas(), getSettings(), getSessionUser()]);
  const prefill: Prefill = { name: user?.full_name ?? '', phone: user?.phone ?? '', email: user?.email ?? '', vehicles: [], addresses: [], subs: [] };
  const db = createClient();
  if (db && user) {
    const [v, a, s] = await Promise.all([
      db.from('vehicles').select('id, type, brand, model, registration_no').order('created_at', { ascending: false }),
      db.from('customer_addresses').select('id, label, kind, address, area_id, map_link').order('created_at', { ascending: false }),
      db.from('subscriptions').select('id, vehicle_type, washes_total, washes_used, expires_on, subscription_plans(name, service_id)').eq('status', 'active').gte('expires_on', todayDhaka()),
    ]);
    prefill.vehicles = (v.data ?? []) as Prefill['vehicles'];
    prefill.addresses = (a.data ?? []) as Prefill['addresses'];
    prefill.subs = (s.data ?? []).map((r) => {
      const plan = r.subscription_plans as unknown as { name: string; service_id: string };
      return { id: r.id, plan_name: plan.name, service_id: plan.service_id, vehicle_type: r.vehicle_type, left: r.washes_total - r.washes_used, expires_on: r.expires_on! };
    });
  }
  const vehicle = searchParams.vehicle === 'car' || searchParams.vehicle === 'motorcycle' ? searchParams.vehicle : undefined;
  return (
    <>
      <PageHero eyebrow="Booking" title="Book your wash" />
      <ConfigNotice />
      {services.length === 0 && <CatalogProblem message={await getCatalogProblem()} />}
      <div className="container-x section !pt-10">
        <BookingWizard services={services} addons={addons} areas={areas} codEnabled={Boolean(settings.cod_enabled)} signedIn={Boolean(user)} prefill={prefill}
          initial={{ vehicle, service: searchParams.service, area: searchParams.area }} />
      </div>
    </>
  );
}

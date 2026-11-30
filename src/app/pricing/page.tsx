import type { Metadata } from 'next';
import Link from 'next/link';
import { Check } from 'lucide-react';
import { getServices, getCatalogProblem } from '@/lib/data';
import { ConfigNotice, CatalogProblem, Empty, PageHero } from '@/components/ui';
import { bdt } from '@/lib/format';

export const revalidate = 60;
export const metadata: Metadata = {
  title: 'Car & Bike Wash Prices in Sylhet',
  description: 'Transparent pricing for doorstep car wash and bike wash in Sylhet. Compare packages and see exactly what is included.',
  alternates: { canonical: '/pricing' },
};

export default async function PricingPage() {
  const services = await getServices();
  return (
    <>
      <PageHero eyebrow="Pricing" title="Transparent pricing, compare every package">Prices come straight from our live catalog. The total is always shown before you confirm a booking.</PageHero>
      <ConfigNotice />
      {services.length === 0 && <CatalogProblem message={await getCatalogProblem()} />}
      <div className="container-x section space-y-14">
        {(['car', 'motorcycle'] as const).map((vt) => {
          const list = services.filter((s) => s.vehicle_types.includes(vt));
          return (
            <section key={vt}>
              <h2 className="text-2xl font-extrabold capitalize">{vt === 'car' ? 'Cars' : 'Motorcycles'}</h2>
              {list.length ? (
                <div className="mt-6 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
                  {list.map((s) => (
                    <article key={s.id} className="card flex flex-col p-6">
                      <h3 className="text-lg font-bold">{s.name}</h3>
                      <p className="mt-3 font-heading text-4xl font-extrabold text-navy">{bdt(s.price)}</p>
                      <p className="mt-1 text-xs text-muted">About {s.duration_minutes} min</p>
                      <ul className="mt-5 flex-1 space-y-2 text-sm">{s.features.map((f) => <li key={f} className="flex gap-2"><Check size={16} className="mt-0.5 shrink-0 text-teal" />{f}</li>)}</ul>
                      <Link href={`/book?service=${s.id}&vehicle=${vt}`} className="btn-primary mt-6">Book this package</Link>
                    </article>
                  ))}
                </div>
              ) : <div className="mt-6"><Empty>Packages for this vehicle type are not published yet.</Empty></div>}
            </section>
          );
        })}
      </div>
    </>
  );
}

import type { Metadata } from 'next';
import { getServices, getAddons, getCatalogProblem } from '@/lib/data';
import { ConfigNotice, CatalogProblem, Empty, PageHero, ServiceCard } from '@/components/ui';
import { bdt } from '@/lib/format';

export const revalidate = 60;
export const metadata: Metadata = {
  title: 'Car & Bike Cleaning Services in Sylhet',
  description: 'Basic exterior wash, interior cleaning, premium full cleaning and motorcycle cleaning delivered to your doorstep in Sylhet.',
  alternates: { canonical: '/services' },
};

export default async function ServicesPage() {
  const [services, addons] = await Promise.all([getServices(), getAddons()]);
  const groups = [['Car services', 'car'], ['Motorcycle services', 'motorcycle']] as const;
  return (
    <>
      <PageHero eyebrow="Services" title="Doorstep car and bike cleaning in Sylhet">Choose the package that fits your vehicle. Every service is performed at your chosen location.</PageHero>
      <ConfigNotice />
      {services.length === 0 && <CatalogProblem message={await getCatalogProblem()} />}
      <div className="container-x section space-y-14">
        {groups.map(([title, vt]) => {
          const list = services.filter((s) => s.vehicle_types.includes(vt));
          return (
            <section key={vt} aria-label={title}>
              <h2 className="text-2xl font-extrabold">{title}</h2>
              {list.length ? <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{list.map((s) => <ServiceCard key={s.id} s={s} />)}</div>
                : <div className="mt-6"><Empty>No {vt} services are published yet.</Empty></div>}
            </section>
          );
        })}
        {addons.length > 0 && (
          <section aria-label="Additional services">
            <h2 className="text-2xl font-extrabold">Add-ons</h2>
            <ul className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{addons.map((a) => (
              <li key={a.id} className="card flex items-center justify-between gap-3 p-4"><div><p className="font-semibold">{a.name}</p>{a.description && <p className="text-xs text-muted">{a.description}</p>}</div><span className="font-bold text-navy">{bdt(a.price)}</span></li>
            ))}</ul>
          </section>
        )}
      </div>
    </>
  );
}

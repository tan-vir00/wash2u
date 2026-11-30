import Link from 'next/link';
import Image from 'next/image';
import { CalendarClock, MapPin, ListChecks, Clock, Wallet, ShieldCheck, Users, Smile, CalendarRange, Building2, Star, ArrowRight } from 'lucide-react';
import { getServices, getAreas, getPlans, getReviews, getSettings, startingPrice, getCatalogProblem } from '@/lib/data';
import { BookingWidget } from '@/components/BookingWidget';
import { ConfigNotice, CatalogProblem, ServiceCard, Empty } from '@/components/ui';
import { bdt } from '@/lib/format';

export const revalidate = 60;

const steps = [
  { n: '01', icon: ListChecks, t: 'Choose Your Service', d: 'Select your vehicle and preferred cleaning package.' },
  { n: '02', icon: CalendarClock, t: 'Schedule Your Wash', d: 'Choose a convenient date, time and location.' },
  { n: '03', icon: MapPin, t: 'Relax, We Come to You', d: 'Our cleaning professionals arrive with the necessary equipment.' },
];
const why = [
  { icon: MapPin, t: 'Convenient Doorstep Service', d: 'We come to your home, office or any suitable place.' },
  { icon: Wallet, t: 'Transparent Pricing', d: 'See the price and what is included before you book.' },
  { icon: CalendarClock, t: 'Flexible Scheduling', d: 'Pick the date and time slot that suits your day.' },
  { icon: Users, t: 'Trained Cleaning Professionals', d: 'Cleaners are trained on quality and equipment use.' },
  { icon: Clock, t: 'Time-Saving Experience', d: 'No travel and no waiting in a washing-center queue.' },
  { icon: Smile, t: 'Customer Satisfaction', d: 'Rate every completed service so we keep improving.' },
];

export default async function Home() {
  const [services, areas, plans, reviews, settings] = await Promise.all([getServices(), getAreas(), getPlans(), getReviews(), getSettings()]);
  const carFrom = startingPrice(services, 'car'), bikeFrom = startingPrice(services, 'motorcycle');
  return (
    <>
      <section className="relative overflow-hidden bg-navy text-white">
        {settings.hero_image_url && <Image src={settings.hero_image_url} alt="" fill priority sizes="100vw" className="object-cover opacity-30" />}
        <div className="container-x relative grid items-center gap-10 py-14 sm:py-20 lg:grid-cols-[1.15fr_0.85fr]">
          <div>
            <p className="eyebrow !text-teal-50/80">Doorstep vehicle cleaning · Sylhet</p>
            <h1 className="mt-3 text-4xl font-extrabold leading-[1.08] !text-white sm:text-5xl lg:text-6xl">Car Wash, Delivered to Your Doorstep.</h1>
            <p className="mt-5 max-w-xl text-base text-slate-300 sm:text-lg">Skip the queue. Save your time. Get professional vehicle cleaning at your home, office, or preferred location in Sylhet.</p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link href="/book" className="btn-primary">Book a Wash</Link>
              <Link href="/services" className="btn border border-white/25 text-white hover:bg-white/10">Explore Services</Link>
            </div>
            <p className="mt-6 text-sm text-slate-400">Your Vehicle. Your Location. Our Service.</p>
          </div>
          <BookingWidget services={services} areas={areas} />
        </div>
      </section>
      <ConfigNotice />
      {services.length === 0 && <CatalogProblem message={await getCatalogProblem()} />}

      <section className="section" aria-labelledby="how">
        <div className="container-x">
          <p className="eyebrow">How it works</p>
          <h2 id="how" className="mt-2 text-3xl font-extrabold">Three steps to a clean vehicle</h2>
          <ol className="mt-10 grid gap-5 md:grid-cols-3">
            {steps.map(({ n, icon: I, t, d }) => (
              <li key={n} className="card p-6">
                <div className="flex items-center justify-between"><span className="font-heading text-3xl font-extrabold text-navy/20">{n}</span><span className="rounded-xl bg-teal-50 p-2.5 text-teal"><I size={22} /></span></div>
                <h3 className="mt-4 text-lg font-bold">{t}</h3><p className="mt-1.5 text-sm text-muted">{d}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="section bg-surface" aria-labelledby="svc">
        <div className="container-x">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div><p className="eyebrow">Services</p><h2 id="svc" className="mt-2 text-3xl font-extrabold">Cleaning for every vehicle</h2></div>
            <Link href="/services" className="btn-secondary btn-sm">All services <ArrowRight size={14} /></Link>
          </div>
          {services.length ? <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">{services.slice(0, 4).map((s) => <ServiceCard key={s.id} s={s} />)}</div>
            : <div className="mt-8"><Empty>Services will appear here once they are published in the admin dashboard.</Empty></div>}
        </div>
      </section>

      <section className="section" aria-labelledby="why">
        <div className="container-x">
          <p className="eyebrow">Why Wash2You</p><h2 id="why" className="mt-2 text-3xl font-extrabold">Why choose Wash2You?</h2>
          <div className="mt-10 grid gap-x-8 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
            {why.map(({ icon: I, t, d }) => (
              <div key={t} className="flex gap-4"><span className="h-fit rounded-xl bg-navy p-2.5 text-white"><I size={20} /></span><div><h3 className="font-bold">{t}</h3><p className="mt-1 text-sm text-muted">{d}</p></div></div>
            ))}
          </div>
        </div>
      </section>

      <section className="section bg-surface" aria-labelledby="price">
        <div className="container-x grid gap-8 lg:grid-cols-2">
          <div>
            <p className="eyebrow">Pricing</p><h2 id="price" className="mt-2 text-3xl font-extrabold">Clear prices, no surprises</h2>
            <p className="mt-3 text-muted">Prices depend on your vehicle and package. You see the total before you confirm.</p>
            <Link href="/pricing" className="btn-dark mt-6">Compare packages</Link>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {[['Car', carFrom], ['Motorcycle', bikeFrom]].map(([l, p]) => (
              <div key={l as string} className="card p-6"><p className="text-sm text-muted">{l} wash from</p><p className="mt-1 font-heading text-3xl font-extrabold text-navy">{p != null ? bdt(p as number) : '—'}</p></div>
            ))}
          </div>
        </div>
      </section>

      <section className="section" aria-labelledby="sub">
        <div className="container-x card flex flex-col items-start justify-between gap-6 p-8 sm:flex-row sm:items-center">
          <div className="flex gap-4"><span className="h-fit rounded-xl bg-teal-50 p-3 text-teal"><CalendarRange /></span>
            <div><h2 id="sub" className="text-2xl font-extrabold">Weekly &amp; monthly cleaning plans</h2>
              <p className="mt-1.5 max-w-xl text-sm text-muted">{plans.length ? `${plans.length} plan${plans.length > 1 ? 's' : ''} available. Keep your vehicle clean on a regular schedule.` : 'Recurring plans are being set up. Check back soon.'}</p></div></div>
          <Link href="/subscription" className="btn-primary shrink-0">View plans</Link>
        </div>
      </section>

      <section className="section bg-surface" aria-labelledby="cov">
        <div className="container-x">
          <p className="eyebrow">Service coverage</p><h2 id="cov" className="mt-2 text-3xl font-extrabold">Now serving Sylhet</h2>
          {areas.length ? (
            <ul className="mt-6 flex flex-wrap gap-2">{areas.map((a) => <li key={a.id} className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium">{a.name}</li>)}</ul>
          ) : <p className="mt-4 max-w-xl text-muted">We are launching in selected areas of Sylhet. Supported areas are listed here as soon as they are activated.</p>}
        </div>
      </section>

      <section className="section" aria-labelledby="corp">
        <div className="container-x grid items-center gap-8 lg:grid-cols-2">
          <div>
            <p className="eyebrow">Corporate solutions</p><h2 id="corp" className="mt-2 text-3xl font-extrabold">Clean vehicles for your business</h2>
            <p className="mt-3 text-muted">Regular cleaning for offices, car rental businesses, organizations and corporate fleets.</p>
            <Link href="/corporate" className="btn-dark mt-6">Request Corporate Service</Link>
          </div>
          <ul className="grid grid-cols-2 gap-3 text-sm font-semibold">
            {['Offices', 'Car rental businesses', 'Organizations', 'Corporate fleets'].map((x) => <li key={x} className="card flex items-center gap-3 p-4"><Building2 size={18} className="text-teal" />{x}</li>)}
          </ul>
        </div>
      </section>

      <section className="section bg-surface" aria-labelledby="rev">
        <div className="container-x">
          <p className="eyebrow">Customer feedback</p><h2 id="rev" className="mt-2 text-3xl font-extrabold">What customers say</h2>
          {reviews.length ? (
            <div className="mt-8 grid gap-5 md:grid-cols-3">{reviews.slice(0, 3).map((r) => (
              <figure key={r.id} className="card p-6">
                <div className="flex gap-0.5 text-amber-500" aria-label={`${r.rating} out of 5`}>{Array.from({ length: r.rating }).map((_, i) => <Star key={i} size={16} fill="currentColor" />)}</div>
                <blockquote className="mt-3 text-sm">“{r.comment}”</blockquote>
                <figcaption className="mt-3 text-xs font-semibold text-muted">{r.first_name || 'Customer'} · verified booking</figcaption>
              </figure>))}</div>
          ) : <div className="mt-6 max-w-xl"><Empty>We are just getting started. After your first completed wash you can rate the service, and verified reviews will appear here.</Empty></div>}
        </div>
      </section>

      <section className="bg-navy py-16 text-center text-white">
        <div className="container-x">
          <ShieldCheck className="mx-auto text-teal" />
          <h2 className="mt-3 text-3xl font-extrabold !text-white sm:text-4xl">Your Vehicle Deserves Better. We Come to You.</h2>
          <Link href="/book" className="btn-primary mt-7">Schedule Your First Wash</Link>
        </div>
      </section>
    </>
  );
}

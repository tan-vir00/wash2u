import Link from 'next/link';
import { Droplets, Bike, Car, AlertTriangle } from 'lucide-react';
import type { BookingStatus, Service } from '@/lib/types';
import { STATUS_LABEL, STATUS_STYLE, bdt } from '@/lib/format';
import { hasSupabase } from '@/lib/supabase/server';

export function StatusBadge({ status }: { status: BookingStatus }) {
  return <span className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-semibold ring-1 ring-inset ${STATUS_STYLE[status]}`}>{STATUS_LABEL[status]}</span>;
}

export function PageHero({ eyebrow, title, children }: { eyebrow?: string; title: string; children?: React.ReactNode }) {
  return (
    <section className="bg-surface">
      <div className="container-x py-14 sm:py-16">
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h1 className="mt-2 max-w-3xl text-3xl font-extrabold sm:text-4xl">{title}</h1>
        {children && <p className="mt-4 max-w-2xl text-base text-muted sm:text-lg">{children}</p>}
      </div>
    </section>
  );
}

export function ConfigNotice() {
  if (hasSupabase()) return null;
  return (
    <div role="alert" className="container-x my-6">
      <div className="flex gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
        <AlertTriangle className="mt-0.5 shrink-0" size={18} />
        <p><strong>Backend not configured.</strong> Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY (see .env.example). Services, pricing and booking are loaded from the database, so none are shown until it is connected.</p>
      </div>
    </div>
  );
}

export function CatalogProblem({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <div role="alert" className="container-x my-6">
      <div className="flex gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900"><AlertTriangle className="mt-0.5 shrink-0" size={18} /><p>{message}</p></div>
    </div>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-muted">{children}</div>;
}

export function ServiceImage({ service }: { service: Pick<Service, 'image_url' | 'name' | 'vehicle_types'> }) {
  if (service.image_url) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={service.image_url} alt={service.name} loading="lazy" decoding="async" className="aspect-[16/10] w-full rounded-t-2xl object-cover" />;
  }
  const Icon = service.vehicle_types.length === 1 && service.vehicle_types[0] === 'motorcycle' ? Bike : service.name.toLowerCase().includes('premium') ? Droplets : Car;
  return (
    <div className="flex aspect-[16/10] w-full items-center justify-center rounded-t-2xl bg-gradient-to-br from-navy to-navy-600 text-white/90" aria-hidden="true">
      <Icon size={44} strokeWidth={1.4} />
    </div>
  );
}

export function ServiceCard({ s }: { s: Service }) {
  return (
    <article className="card flex flex-col overflow-hidden">
      <ServiceImage service={s} />
      <div className="flex flex-1 flex-col p-5">
        <h3 className="text-lg font-bold">{s.name}</h3>
        <p className="mt-1.5 text-sm text-muted">{s.description}</p>
        <ul className="mt-4 space-y-1.5 text-sm">
          {s.features.slice(0, 5).map((f) => <li key={f} className="flex gap-2"><span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-teal" />{f}</li>)}
        </ul>
        <div className="mt-auto flex items-end justify-between gap-3 pt-5">
          <div><p className="text-xs text-muted">Starting from</p><p className="font-heading text-xl font-extrabold text-navy">{bdt(s.price)}</p></div>
          <Link href={`/book?service=${s.id}&vehicle=${s.vehicle_types[0]}`} className="btn-primary btn-sm">Book Service</Link>
        </div>
      </div>
    </article>
  );
}

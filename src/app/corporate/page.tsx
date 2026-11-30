import type { Metadata } from 'next';
import { Building2, Car, Briefcase, Truck } from 'lucide-react';
import { PageHero } from '@/components/ui';
import { CorporateForm } from '@/components/CorporateForm';

export const metadata: Metadata = {
  title: 'Corporate Vehicle Cleaning in Sylhet',
  description: 'Regular on-site vehicle cleaning for offices, car rental businesses, organizations and fleets in Sylhet. Request a corporate quote.',
  alternates: { canonical: '/corporate' },
};

export default function CorporatePage() {
  return (
    <>
      <PageHero eyebrow="Corporate" title="Vehicle cleaning for offices and fleets">Tell us about your vehicles. Our team will review your request and follow up with a quote that fits your needs.</PageHero>
      <div className="container-x section grid gap-10 lg:grid-cols-[0.8fr_1.2fr]">
        <div>
          <ul className="space-y-4">
            {[[Building2, 'Offices', 'Staff and visitor vehicles cleaned on site.'], [Car, 'Car rental businesses', 'Keep rental vehicles presentable between hires.'], [Briefcase, 'Organizations', 'Regular cleaning for organization-owned vehicles.'], [Truck, 'Corporate fleets', 'Scheduled cleaning across multiple vehicles.']].map(([I, t, d]) => {
              const Icon = I as typeof Building2;
              return <li key={t as string} className="flex gap-4"><span className="h-fit rounded-xl bg-teal-50 p-2.5 text-teal"><Icon size={20} /></span><div><h2 className="text-base font-bold">{t as string}</h2><p className="text-sm text-muted">{d as string}</p></div></li>;
            })}
          </ul>
        </div>
        <CorporateForm />
      </div>
    </>
  );
}

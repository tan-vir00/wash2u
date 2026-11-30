import type { Metadata } from 'next';
import { getPlans } from '@/lib/data';
import { ConfigNotice, Empty, PageHero } from '@/components/ui';
import { PlanCard } from '@/components/PlanCard';

export const revalidate = 60;
export const metadata: Metadata = {
  title: 'Weekly & Monthly Car Wash Plans in Sylhet',
  description: 'Keep your car or bike clean on a schedule with weekly and monthly doorstep wash plans in Sylhet.',
  alternates: { canonical: '/subscription' },
};

export default async function SubscriptionPage() {
  const plans = await getPlans();
  return (
    <>
      <PageHero eyebrow="Subscription" title="Regular cleaning, planned once">Pick a plan, then book each wash at a time that suits you. Plan washes still follow our appointment availability.</PageHero>
      <ConfigNotice />
      <div className="container-x section">
        {plans.length ? <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">{plans.map((p) => <PlanCard key={p.id} plan={p} />)}</div>
          : <Empty>Subscription plans are not published yet. They will appear here once configured.</Empty>}
        <div className="mt-10 max-w-2xl rounded-2xl bg-surface p-6 text-sm text-muted">
          <h2 className="text-base font-bold text-navy">How subscriptions work</h2>
          <ol className="mt-2 list-decimal space-y-1 pl-5">
            <li>Sign in and request a plan. Your request is pending until our team confirms it.</li>
            <li>Once activated, the validity period starts and you can see your remaining washes in your account.</li>
            <li>Book each wash from the booking page and choose your subscription. Slots are subject to availability.</li>
          </ol>
        </div>
      </div>
    </>
  );
}

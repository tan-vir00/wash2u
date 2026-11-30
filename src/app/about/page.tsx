import type { Metadata } from 'next';
import Link from 'next/link';
import { PageHero } from '@/components/ui';

export const metadata: Metadata = {
  title: 'About Wash2You', description: 'Wash2You brings professional vehicle cleaning to your doorstep in Sylhet, Bangladesh.', alternates: { canonical: '/about' },
};

export default function About() {
  return (
    <>
      <PageHero eyebrow="About us" title="We bring the car wash to you">Wash2You is an on-demand vehicle cleaning service starting in Sylhet.</PageHero>
      <div className="container-x section grid max-w-3xl gap-6 text-[15px] leading-7 text-ink/90">
        <p>In Sylhet, cleaning a car or motorbike usually means travelling to a washing center and waiting for a turn. For people with busy schedules, that time adds up.</p>
        <p>Wash2You reverses this. You choose your vehicle, package, location and time online, and a trained cleaning professional arrives at your home, office or another suitable place with the necessary tools and supplies.</p>
        <h2 className="mt-4 text-2xl font-extrabold">What we stand for</h2>
        <ul className="list-disc space-y-2 pl-5">
          <li><strong>Convenience:</strong> no queues, no travel.</li>
          <li><strong>Transparency:</strong> you see what is included and what it costs before you book.</li>
          <li><strong>Quality:</strong> cleaners are trained, and every completed service can be rated.</li>
          <li><strong>Opportunity:</strong> we create income for people working in vehicle cleaning.</li>
        </ul>
        <h2 className="mt-4 text-2xl font-extrabold">Where we operate</h2>
        <p>We are launching in selected areas of Sylhet and plan to grow to other cities in Bangladesh based on customer demand and the availability of trained cleaners.</p>
        <div><Link href="/book" className="btn-primary">Book a wash</Link></div>
      </div>
    </>
  );
}

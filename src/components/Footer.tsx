import Link from 'next/link';
import { Logo } from './Logo';
import { getSettings } from '@/lib/data';

export async function Footer() {
  const s = await getSettings();
  return (
    <footer className="bg-navy text-slate-300">
      <div className="container-x grid gap-10 py-14 md:grid-cols-4">
        <div className="md:col-span-2">
          <Logo light />
          <p className="mt-4 max-w-sm text-sm text-slate-400">Your Vehicle. Your Location. Our Service. Doorstep car and motorcycle cleaning, starting in Sylhet.</p>
        </div>
        <div>
          <h3 className="mb-3 font-heading text-sm font-bold text-white">Explore</h3>
          <ul className="space-y-2 text-sm">
            {[['/services', 'Services'], ['/pricing', 'Pricing'], ['/subscription', 'Subscription'], ['/corporate', 'Corporate'], ['/faq', 'FAQ']].map(([h, l]) => (
              <li key={h}><Link className="hover:text-white" href={h}>{l}</Link></li>
            ))}
          </ul>
        </div>
        <div>
          <h3 className="mb-3 font-heading text-sm font-bold text-white">Contact</h3>
          <ul className="space-y-2 text-sm">
            {s.support_phone && <li><a className="hover:text-white" href={`tel:${s.support_phone}`}>{s.support_phone}</a></li>}
            {s.support_email && <li><a className="hover:text-white" href={`mailto:${s.support_email}`}>{s.support_email}</a></li>}
            {s.business_address && <li>{s.business_address}</li>}
            <li><Link className="hover:text-white" href="/contact">Contact page</Link></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10 py-5 text-center text-xs text-slate-500">© {new Date().getFullYear()} Wash2You. All rights reserved.</div>
    </footer>
  );
}

import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { LayoutDashboard, CalendarCheck, Sparkles, Clock, Users, UserCog, Repeat, Star, Wallet, Building2 } from 'lucide-react';
import { getSessionUser } from '@/lib/data';

export const metadata: Metadata = { title: 'Admin', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

const links = [
  ['/admin', 'Dashboard', LayoutDashboard], ['/admin/bookings', 'Bookings', CalendarCheck], ['/admin/services', 'Services', Sparkles],
  ['/admin/schedule', 'Schedule & settings', Clock], ['/admin/cleaners', 'Cleaners', UserCog], ['/admin/customers', 'Customers', Users],
  ['/admin/subscriptions', 'Subscriptions', Repeat], ['/admin/feedback', 'Feedback', Star], ['/admin/finance', 'Finance', Wallet], ['/admin/corporate', 'Corporate', Building2],
] as const;

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await getSessionUser();
  if (!user) redirect('/login?next=/admin');
  if (user.role !== 'admin') redirect('/');
  return (
    <div className="container-x grid gap-6 py-8 lg:grid-cols-[220px_1fr]">
      <nav aria-label="Admin" className="lg:sticky lg:top-24 lg:h-fit">
        <ul className="flex gap-1 overflow-x-auto lg:flex-col">
          {links.map(([h, l, I]) => <li key={h}><Link href={h} className="flex items-center gap-2.5 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium text-ink/80 hover:bg-surface hover:text-navy"><I size={16} />{l}</Link></li>)}
        </ul>
      </nav>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

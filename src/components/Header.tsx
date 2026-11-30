import Link from 'next/link';
import { Logo } from './Logo';
import { MobileNav } from './MobileNav';
import { getSessionUser } from '@/lib/data';

export const NAV = [
  { href: '/', label: 'Home' }, { href: '/services', label: 'Services' }, { href: '/pricing', label: 'Pricing' },
  { href: '/subscription', label: 'Subscription' }, { href: '/corporate', label: 'Corporate' },
  { href: '/about', label: 'About' }, { href: '/contact', label: 'Contact' },
];

export async function Header() {
  const user = await getSessionUser();
  const account = user ? { href: user.role === 'admin' ? '/admin' : '/account', label: user.role === 'admin' ? 'Admin' : 'My account' } : { href: '/login', label: 'Log in' };
  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/70 bg-white/85 backdrop-blur">
      <div className="container-x flex h-16 items-center justify-between gap-4">
        <Logo />
        <nav className="hidden items-center gap-1 lg:flex" aria-label="Main">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} className="rounded-lg px-3 py-2 text-sm font-medium text-ink/80 hover:bg-surface hover:text-navy">{n.label}</Link>
          ))}
        </nav>
        <div className="hidden items-center gap-2 lg:flex">
          <Link href={account.href} className="btn-secondary btn-sm">{account.label}</Link>
          <Link href="/book" className="btn-primary btn-sm">Book Now</Link>
        </div>
        <MobileNav nav={NAV} account={account} />
      </div>
    </header>
  );
}

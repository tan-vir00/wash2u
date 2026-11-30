'use client';
import Link from 'next/link';
import { useState } from 'react';
import { Menu, X } from 'lucide-react';

export function MobileNav({ nav, account }: { nav: { href: string; label: string }[]; account: { href: string; label: string } }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="lg:hidden">
      <div className="flex items-center gap-2">
        <Link href="/book" className="btn-primary btn-sm">Book Now</Link>
        <button aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open} onClick={() => setOpen(!open)} className="rounded-lg p-2 text-navy hover:bg-surface">
          {open ? <X size={22} /> : <Menu size={22} />}
        </button>
      </div>
      {open && (
        <nav aria-label="Mobile" className="absolute inset-x-0 top-16 border-b border-slate-200 bg-white shadow-lg">
          <ul className="container-x grid gap-1 py-3">
            {[...nav, account].map((n) => (
              <li key={n.href}>
                <Link href={n.href} onClick={() => setOpen(false)} className="block rounded-lg px-3 py-3 text-base font-medium text-ink hover:bg-surface">{n.label}</Link>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </div>
  );
}

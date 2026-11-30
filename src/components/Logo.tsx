import Link from 'next/link';

export function Logo({ light = false }: { light?: boolean }) {
  return (
    <Link href="/" className="inline-flex items-center gap-2.5" aria-label="Wash2You home">
      <svg width="30" height="30" viewBox="0 0 32 32" aria-hidden="true">
        <rect width="32" height="32" rx="8" fill="#008F91" />
        <path d="M16 6.5c3.6 4.3 6 7.2 6 10.4a6 6 0 0 1-12 0c0-3.2 2.4-6.100 6-10.400Z" fill="#fff" />
        <path d="M13 17.500a3 3 0 0 0 3 3" stroke="#008F91" strokeWidth="1.600" strokeLinecap="round" fill="none" />
      </svg>
      <span className={`font-heading text-lg font-extrabold tracking-tight ${light ? 'text-white' : 'text-navy'}`}>
        Wash<span className="text-teal">2</span>You
      </span>
    </Link>
  );
}

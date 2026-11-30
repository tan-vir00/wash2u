import type { Metadata, Viewport } from 'next';
import './globals.css';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { getSettings } from '@/lib/data';

export const dynamic = 'force-dynamic';

const site = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000';

export const metadata: Metadata = {
  metadataBase: new URL(site),
  title: { default: 'Wash2You | Doorstep Car & Bike Wash in Sylhet', template: '%s | Wash2You' },
  description: 'Book a doorstep car wash or bike wash in Sylhet. Skip the queue: professional vehicle cleaning at your home, office or preferred location.',
  openGraph: { type: 'website', siteName: 'Wash2You', title: 'Wash2You | Doorstep Car & Bike Wash in Sylhet', description: 'Your Vehicle. Your Location. Our Service.', url: site, locale: 'en_BD' },
  alternates: { canonical: '/' },
};
export const viewport: Viewport = { themeColor: '#0B1D35', width: 'device-width', initialScale: 1 };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const s = await getSettings();
  // Structured data only contains facts we actually have: no invented address, rating or hours.
  const ld = {
    '@context': 'https://schema.org', '@type': 'LocalBusiness', name: 'Wash2You', url: site,
    description: 'On-demand doorstep car and motorcycle cleaning in Sylhet, Bangladesh.',
    areaServed: { '@type': 'City', name: 'Sylhet' }, ...(s.support_phone ? { telephone: s.support_phone } : {}),
    ...(s.support_email ? { email: s.support_email } : {}),
  };
  return (
    <html lang="en">
      <body>
        <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-white focus:px-3 focus:py-2">Skip to content</a>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />
        <Header />
        <main id="main">{children}</main>
        <Footer />
      </body>
    </html>
  );
}

import type { Metadata } from 'next';
import { Phone, Mail, MapPin, MessageCircle, Clock } from 'lucide-react';
import { getSettings } from '@/lib/data';
import { PageHero, Empty } from '@/components/ui';

export const revalidate = 60;
export const metadata: Metadata = { title: 'Contact Wash2You', description: 'Contact Wash2You for bookings, questions or corporate enquiries in Sylhet.', alternates: { canonical: '/contact' } };

export default async function Contact() {
  const s = await getSettings();
  const wa = s.whatsapp_number?.replace(/\D/g, '');
  const rows = [
    s.support_phone && { I: Phone, l: 'Phone', v: s.support_phone, h: `tel:${s.support_phone}` },
    wa && { I: MessageCircle, l: 'WhatsApp', v: s.whatsapp_number!, h: `https://wa.me/${wa}` },
    s.support_email && { I: Mail, l: 'Email', v: s.support_email, h: `mailto:${s.support_email}` },
    s.business_address && { I: MapPin, l: 'Address', v: s.business_address },
    s.business_hours_text && { I: Clock, l: 'Hours', v: s.business_hours_text },
  ].filter(Boolean) as { I: typeof Phone; l: string; v: string; h?: string }[];
  const map = process.env.NEXT_PUBLIC_GOOGLE_MAPS_EMBED_URL;
  return (
    <>
      <PageHero eyebrow="Contact" title="Talk to the Wash2You team">Questions about a booking, a package or a corporate request? Reach us here.</PageHero>
      <div className="container-x section max-w-3xl">
        {rows.length ? (
          <ul className="grid gap-4 sm:grid-cols-2">{rows.map(({ I, l, v, h }) => (
            <li key={l} className="card flex gap-4 p-5"><span className="h-fit rounded-xl bg-teal-50 p-2.5 text-teal"><I size={20} /></span>
              <div><p className="text-xs font-semibold uppercase tracking-wide text-muted">{l}</p>{h ? <a href={h} className="font-semibold text-navy hover:text-teal">{v}</a> : <p className="font-semibold text-navy">{v}</p>}</div></li>))}</ul>
        ) : <Empty>Contact details have not been added yet. The owner can add them in Admin → Settings.</Empty>}
        {map && <iframe title="Map" src={map} loading="lazy" className="mt-8 h-72 w-full rounded-2xl border-0" referrerPolicy="no-referrer-when-downgrade" />}
      </div>
    </>
  );
}

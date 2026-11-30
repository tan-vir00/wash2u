import type { Metadata } from 'next';
import { PageHero } from '@/components/ui';

export const metadata: Metadata = { title: 'FAQ | Doorstep Car Wash in Sylhet', description: 'Answers about booking, payment, service areas and cancellations for Wash2You doorstep car and bike wash in Sylhet.', alternates: { canonical: '/faq' } };

const faqs = [
  ['Where do you operate?', 'We currently serve selected areas of Sylhet. The booking form only lists areas that are active, and you cannot book outside them.'],
  ['What do I need to provide?', 'Our cleaners bring the necessary equipment and supplies. Please make sure the vehicle is accessible at the booked time and location.'],
  ['How do I pay?', 'Initially you pay cash after the service, where enabled. Online payment options such as bKash, Nagad and card payment are not available yet.'],
  ['How is the price decided?', 'Prices depend on your vehicle type and selected package, and any add-ons. The full breakdown is shown before you submit your booking.'],
  ['How do I know my booking is confirmed?', 'After submitting, you receive a booking ID and your booking shows as Pending. It is Confirmed once our team accepts it. You can follow the status on the confirmation page or in your account.'],
  ['Can I cancel or reschedule?', 'Signed-in customers can cancel eligible bookings online up to a cut-off time before the appointment. For anything else, contact us.'],
  ['What if the weather is bad?', 'Bad weather can delay or move an appointment. We will contact you to reschedule.'],
  ['Do you offer weekly or monthly plans?', 'Yes, see the Subscription page. Plan washes are still booked into available slots.'],
  ['Can businesses book?', 'Yes. Use the Corporate page to request a quote for offices, rental businesses and fleets.'],
];

export default function FAQ() {
  const ld = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faqs.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) };
  return (
    <>
      <PageHero eyebrow="FAQ" title="Frequently asked questions" />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />
      <div className="container-x section max-w-3xl space-y-3">
        {faqs.map(([q, a]) => (
          <details key={q} className="card group p-5 open:shadow-md">
            <summary className="cursor-pointer list-none font-semibold text-navy marker:hidden">{q}</summary>
            <p className="mt-3 text-sm text-muted">{a}</p>
          </details>
        ))}
      </div>
    </>
  );
}

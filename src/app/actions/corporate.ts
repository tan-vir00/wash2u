'use server';
import { corporateSchema, flat } from '@/lib/validation';
import { createAdminClient } from '@/lib/supabase/admin';
import type { FormState } from '@/components/Form';

export async function submitCorporate(_: FormState, fd: FormData): Promise<FormState> {
  if (String(fd.get('website') ?? '')) return { ok: 'Thank you. Our team will contact you.' }; // honeypot
  const parsed = corporateSchema.safeParse({
    company_name: fd.get('company_name'), contact_person: fd.get('contact_person'), phone: fd.get('phone'), email: fd.get('email') ?? '',
    address: fd.get('address'), vehicle_count: fd.get('vehicle_count'), vehicle_categories: fd.getAll('vehicle_categories'),
    frequency: fd.get('frequency') ?? undefined, requirements: fd.get('requirements') ?? undefined,
  });
  if (!parsed.success) return { error: 'Please fix the highlighted fields.', fields: flat(parsed.error) };
  const db = createAdminClient();
  if (!db) return { error: 'Service is not configured yet. Please contact us directly.' };
  const { error } = await db.from('corporate_inquiries').insert(parsed.data);
  if (error) return { error: 'Could not save your request. Please try again.' };
  await db.from('notifications').insert({ audience: 'admin', type: 'corporate_inquiry', title: `Corporate quote request: ${parsed.data.company_name}`, body: `${parsed.data.vehicle_count} vehicles` });
  return { ok: 'Request received. Our team will review it and contact you. No pricing is promised until we speak.' };
}

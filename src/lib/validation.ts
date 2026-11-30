import { z } from 'zod';

export const BD_PHONE = /^(\+?88)?01[3-9]\d{8}$/;
const phone = z.string().trim().transform((s) => s.replace(/[\s-]/g, '')).refine((s) => BD_PHONE.test(s), 'Enter a valid Bangladesh mobile number');
const uuid = z.string().uuid();
const opt = (max = 200) => z.string().trim().max(max).optional().transform((v) => v || undefined);

export const bookingSchema = z.object({
  vehicle_type: z.enum(['car', 'motorcycle']),
  vehicle_brand: opt(60), vehicle_model: opt(60), registration_no: opt(30),
  service_id: uuid.optional(),
  addon_ids: z.array(uuid).max(10).default([]),
  subscription_id: uuid.optional(),
  customer_name: z.string().trim().min(2, 'Name is required').max(80),
  customer_phone: phone,
  customer_email: z.string().trim().email().max(120).optional().or(z.literal('').transform(() => undefined)),
  location_kind: z.enum(['home', 'office', 'other']),
  address: z.string().trim().min(5, 'Enter the full service address').max(300),
  area_id: uuid,
  map_link: z.string().trim().url('Enter a valid link').max(500).optional().or(z.literal('').transform(() => undefined)),
  instructions: opt(500),
  service_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  slot_id: uuid,
  alt_slot_id: uuid.optional().or(z.literal('').transform(() => undefined)),
  payment_method: z.literal('cash_on_service').default('cash_on_service'),
}).refine((v) => v.service_id || v.subscription_id, { message: 'Select a service', path: ['service_id'] });

export const corporateSchema = z.object({
  company_name: z.string().trim().min(2).max(120),
  contact_person: z.string().trim().min(2).max(80),
  phone,
  email: z.string().trim().email().max(120).optional().or(z.literal('').transform(() => undefined)),
  address: z.string().trim().min(5).max(300),
  vehicle_count: z.coerce.number().int().min(1).max(10000),
  vehicle_categories: z.array(z.enum(['car', 'motorcycle', 'other'])).min(1, 'Select at least one vehicle category'),
  frequency: opt(60), requirements: opt(1000),
});

export const registerSchema = z.object({
  full_name: z.string().trim().min(2).max(80),
  email: z.string().trim().email(),
  phone,
  password: z.string().min(8, 'Use at least 8 characters').max(72),
});
export const loginSchema = z.object({ email: z.string().trim().email(), password: z.string().min(1) });

export const flat = (e: z.ZodError) => Object.fromEntries(e.issues.map((i) => [i.path.join('.') || '_', i.message]));

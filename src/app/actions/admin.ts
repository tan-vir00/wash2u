'use server';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';

/** Every admin mutation re-verifies the admin role server-side; RLS and the SQL functions verify it again. */
async function admin() {
  const db = createClient(); if (!db) redirect('/');
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect('/login?next=/admin');
  const { data: me } = await db.from('users').select('role').eq('id', user.id).single();
  if (me?.role !== 'admin') redirect('/');
  return { db, user };
}
const done = (path: string, error?: { message: string } | null, ok = 'Saved.') => {
  revalidatePath(path); revalidatePath('/', 'layout');
  const sep = path.includes('?') ? '&' : '?';
  redirect(`${path}${sep}${error ? 'error' : 'msg'}=${encodeURIComponent(error ? error.message : ok)}`);
};
const s = (fd: FormData, k: string) => String(fd.get(k) ?? '').trim();
const n = (fd: FormData, k: string) => Number(fd.get(k) ?? 0);
const lines = (v: string) => v.split('\n').map((x) => x.trim()).filter(Boolean);
const slugify = (v: string) => v.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const vtypes = (fd: FormData) => fd.getAll('vehicle_types').map(String).filter((v) => v === 'car' || v === 'motorcycle');

// ---------- bookings ----------
export async function setStatus(fd: FormData) {
  const { db } = await admin(); const id = s(fd, 'id');
  const { error } = await db.rpc('update_booking_status', { p_booking: id, p_status: s(fd, 'status'), p_note: s(fd, 'note') || null });
  done(`/admin/bookings/${id}`, error, 'Status updated.');
}
export async function assignCleaner(fd: FormData) {
  const { db } = await admin(); const id = s(fd, 'id');
  const { error } = await db.rpc('assign_cleaner', { p_booking: id, p_cleaner: s(fd, 'cleaner') });
  done(`/admin/bookings/${id}`, error, 'Cleaner assigned.');
}
export async function reschedule(fd: FormData) {
  const { db } = await admin(); const id = s(fd, 'id');
  const { error } = await db.rpc('reschedule_booking', { p_booking: id, p_date: s(fd, 'date'), p_slot: s(fd, 'slot'), p_note: s(fd, 'note') || null });
  done(`/admin/bookings/${id}`, error, 'Booking rescheduled.');
}

// ---------- services ----------
export async function saveService(fd: FormData) {
  const { db } = await admin(); const id = s(fd, 'id');
  const p = z.object({ name: z.string().min(2).max(80), description: z.string().max(500), price: z.number().min(0), duration_minutes: z.number().int().min(1).max(1440), vehicle_types: z.array(z.enum(['car', 'motorcycle'])).min(1) })
    .safeParse({ name: s(fd, 'name'), description: s(fd, 'description'), price: n(fd, 'price'), duration_minutes: n(fd, 'duration_minutes'), vehicle_types: vtypes(fd) });
  if (!p.success) return done('/admin/services', { message: 'Check name, price, duration and vehicle types.' });
  let image_url: string | undefined;
  const file = fd.get('image');
  if (file instanceof File && file.size > 0) {
    if (!file.type.startsWith('image/') || file.size > 3_000_000) return done('/admin/services', { message: 'Image must be an image file under 3 MB.' });
    const path = `${crypto.randomUUID()}.${file.name.split('.').pop()?.toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg'}`;
    const up = await db.storage.from('service-images').upload(path, file, { contentType: file.type });
    if (up.error) return done('/admin/services', up.error);
    image_url = db.storage.from('service-images').getPublicUrl(path).data.publicUrl;
  }
  const { data: cat } = await db.from('service_categories').select('id').eq('vehicle_type', p.data.vehicle_types[0]).limit(1).maybeSingle();
  const row = { ...p.data, features: lines(s(fd, 'features')), active: fd.get('active') === 'on', sort_order: n(fd, 'sort_order'), category_id: cat?.id ?? null, ...(image_url ? { image_url } : {}) };
  const { error } = id ? await db.from('services').update(row).eq('id', id) : await db.from('services').insert({ ...row, slug: `${slugify(p.data.name)}-${Math.random().toString(36).slice(2, 6)}` });
  done('/admin/services', error);
}
export async function deleteService(fd: FormData) {
  const { db } = await admin();
  const { error } = await db.from('services').delete().eq('id', s(fd, 'id'));
  done('/admin/services', error ? { message: 'This service is used by bookings or plans. Deactivate it instead.' } : null, 'Service deleted.');
}
export async function saveAddon(fd: FormData) {
  const { db } = await admin(); const id = s(fd, 'id');
  const row = { name: s(fd, 'name'), description: s(fd, 'description'), price: n(fd, 'price'), duration_minutes: n(fd, 'duration_minutes'), vehicle_types: vtypes(fd), active: fd.get('active') === 'on' };
  if (row.name.length < 2 || !row.vehicle_types.length || !(row.price >= 0)) return done('/admin/services', { message: 'Add-on needs a name, price and vehicle type.' });
  const { error } = id ? await db.from('service_addons').update(row).eq('id', id) : await db.from('service_addons').insert(row);
  done('/admin/services', error);
}
export async function deleteAddon(fd: FormData) {
  const { db } = await admin(); const { error } = await db.from('service_addons').delete().eq('id', s(fd, 'id'));
  done('/admin/services', error ? { message: 'Add-on is used by bookings. Deactivate it instead.' } : null, 'Add-on deleted.');
}

// ---------- schedule ----------
export async function addSlots(fd: FormData) {
  const { db } = await admin();
  const days = fd.getAll('weekday').map(Number).filter((d) => d >= 0 && d <= 6);
  const start = s(fd, 'start_time'), end = s(fd, 'end_time'), capacity = n(fd, 'capacity');
  if (!days.length || !start || !end || end <= start || !(capacity >= 0)) return done('/admin/schedule', { message: 'Choose days, a valid time range and capacity.' });
  const { error } = await db.from('appointment_slots').insert(days.map((weekday) => ({ weekday, start_time: start, end_time: end, capacity })));
  done('/admin/schedule', error ? { message: error.code === '23505' ? 'A slot with that start time already exists on a selected day.' : error.message } : null, 'Slots added.');
}
export async function updateSlot(fd: FormData) {
  const { db } = await admin();
  const { error } = await db.from('appointment_slots').update({ capacity: n(fd, 'capacity'), active: fd.get('active') === 'on' }).eq('id', s(fd, 'id'));
  done('/admin/schedule', error);
}
export async function deleteSlot(fd: FormData) {
  const { db } = await admin(); const { error } = await db.from('appointment_slots').delete().eq('id', s(fd, 'id'));
  done('/admin/schedule', error ? { message: 'Slot has bookings. Deactivate it instead.' } : null, 'Slot deleted.');
}
export async function blockDate(fd: FormData) {
  const { db } = await admin(); const date = s(fd, 'date');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return done('/admin/schedule', { message: 'Choose a date.' });
  const { error } = await db.from('blocked_dates').upsert({ date, reason: s(fd, 'reason') || null });
  done('/admin/schedule', error, 'Date blocked.');
}
export async function unblockDate(fd: FormData) {
  const { db } = await admin(); const { error } = await db.from('blocked_dates').delete().eq('date', s(fd, 'date'));
  done('/admin/schedule', error, 'Date unblocked.');
}
export async function saveArea(fd: FormData) {
  const { db } = await admin(); const id = s(fd, 'id');
  const name = s(fd, 'name');
  if (!id && name.length < 2) return done('/admin/schedule', { message: 'Enter an area name.' });
  const { error } = id ? await db.from('service_areas').update({ active: fd.get('active') === 'on' }).eq('id', id) : await db.from('service_areas').insert({ name, city: 'Sylhet', active: true });
  done('/admin/schedule', error ? { message: error.code === '23505' ? 'That area already exists.' : error.message } : null);
}
export async function deleteArea(fd: FormData) {
  const { db } = await admin(); const { error } = await db.from('service_areas').delete().eq('id', s(fd, 'id'));
  done('/admin/schedule', error ? { message: 'Area is used by bookings. Deactivate it instead.' } : null, 'Area deleted.');
}
export async function saveSettings(fd: FormData) {
  const { db } = await admin();
  const pct = n(fd, 'commission_percent');
  if (!(pct >= 0 && pct <= 100)) return done('/admin/schedule', { message: 'Commission must be between 0 and 100.' });
  const ints = ['max_daily_bookings', 'min_lead_minutes', 'booking_window_days', 'cancel_cutoff_hours'];
  const texts = ['support_phone', 'support_email', 'whatsapp_number', 'business_address', 'business_hours_text', 'facebook_url', 'hero_image_url'];
  const rows = [
    { key: 'cod_enabled', value: fd.get('cod_enabled') === 'on' },
    { key: 'commission_rate', value: Math.round(pct * 100) / 10000 },
    ...ints.map((key) => ({ key, value: Math.max(0, Math.floor(n(fd, key))) })),
    ...texts.filter((k) => s(fd, k)).map((key) => ({ key, value: s(fd, key) })),
  ];
  const { error } = await db.from('admin_settings').upsert(rows.map((r) => ({ ...r, updated_at: new Date().toISOString() })));
  const cleared = texts.filter((k) => !s(fd, k)); // blank text field removes the setting
  if (!error && cleared.length) await db.from('admin_settings').delete().in('key', cleared);
  done('/admin/schedule', error, 'Settings saved. The commission rate applies to bookings completed from now on.');
}

// ---------- cleaners ----------
export async function saveCleaner(fd: FormData) {
  const { db } = await admin(); const id = s(fd, 'id');
  const row = { full_name: s(fd, 'full_name'), phone: s(fd, 'phone'), notes: s(fd, 'notes') || null, active: fd.get('active') === 'on', available: fd.get('available') === 'on' };
  if (row.full_name.length < 2 || row.phone.length < 6) return done('/admin/cleaners', { message: 'Name and phone are required.' });
  const { error } = id ? await db.from('cleaners').update(row).eq('id', id) : await db.from('cleaners').insert({ ...row, active: true, available: true });
  done('/admin/cleaners', error);
}

// ---------- subscriptions ----------
export async function savePlan(fd: FormData) {
  const { db } = await admin(); const id = s(fd, 'id');
  const row = { name: s(fd, 'name'), description: s(fd, 'description'), price: n(fd, 'price'), wash_count: n(fd, 'wash_count'), validity_days: n(fd, 'validity_days'), vehicle_types: vtypes(fd),
    service_id: s(fd, 'service_id'), features: lines(s(fd, 'features')), priority_booking: fd.get('priority_booking') === 'on', active: fd.get('active') === 'on' };
  if (row.name.length < 2 || !(row.price >= 0) || !(row.wash_count >= 1) || !(row.validity_days >= 1) || !row.vehicle_types.length || !row.service_id) return done('/admin/subscriptions', { message: 'Complete all required plan fields.' });
  const { error } = id ? await db.from('subscription_plans').update(row).eq('id', id) : await db.from('subscription_plans').insert(row);
  done('/admin/subscriptions', error);
}
export async function activateSubscription(fd: FormData) {
  const { db } = await admin();
  const { error } = await db.rpc('activate_subscription', { p_sub: s(fd, 'id'), p_payment_received: fd.get('paid') === 'on' });
  done('/admin/subscriptions', error, 'Subscription activated.');
}
export async function cancelSubscription(fd: FormData) {
  const { db } = await admin(); const { error } = await db.rpc('cancel_subscription', { p_sub: s(fd, 'id') });
  done('/admin/subscriptions', error, 'Subscription cancelled.');
}

// ---------- feedback / corporate ----------
export async function moderateReview(fd: FormData) {
  const { db } = await admin();
  const patch: Record<string, unknown> = {};
  if (fd.has('status')) patch.status = s(fd, 'status') === 'hidden' ? 'hidden' : 'visible';
  if (fd.has('admin_response')) patch.admin_response = s(fd, 'admin_response') || null;
  const { error } = await db.from('reviews').update(patch).eq('id', s(fd, 'id'));
  done('/admin/feedback', error);
}
export async function updateInquiry(fd: FormData) {
  const { db } = await admin();
  const status = s(fd, 'status');
  if (!['new', 'contacted', 'quoted', 'won', 'lost'].includes(status)) return done('/admin/corporate', { message: 'Invalid status.' });
  const { error } = await db.from('corporate_inquiries').update({ status, admin_notes: s(fd, 'admin_notes') || null }).eq('id', s(fd, 'id'));
  done('/admin/corporate', error);
}
export async function markAdminNotificationsRead() {
  const { db } = await admin();
  await db.from('notifications').update({ read_at: new Date().toISOString() }).eq('audience', 'admin').is('read_at', null);
  done('/admin');
}

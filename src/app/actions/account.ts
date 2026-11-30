'use server';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';

async function ctx() {
  const db = createClient(); if (!db) redirect('/account?error=' + encodeURIComponent('Service is not configured.'));
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect('/login?next=/account');
  return { db, user };
}
const back = (msg: string, err = false) => redirect(`/account?${err ? 'error' : 'msg'}=${encodeURIComponent(msg)}`);
const str = (fd: FormData, k: string) => String(fd.get(k) ?? '').trim();

export async function cancelBooking(fd: FormData) {
  const { db } = await ctx();
  const { error } = await db.rpc('cancel_my_booking', { p_booking: str(fd, 'booking'), p_reason: str(fd, 'reason') || null });
  revalidatePath('/account');
  back(error ? error.message : 'Booking cancelled.', !!error);
}

export async function submitReview(fd: FormData) {
  const { db } = await ctx();
  const rating = Number(fd.get('rating'));
  if (!(rating >= 1 && rating <= 5)) back('Choose a rating from 1 to 5.', true);
  const { error } = await db.rpc('submit_review', { p_booking: str(fd, 'booking'), p_rating: rating, p_comment: str(fd, 'comment').slice(0, 1000) || null });
  revalidatePath('/account');
  back(error ? error.message : 'Thanks for your feedback!', !!error);
}

export async function addVehicle(fd: FormData) {
  const { db, user } = await ctx();
  const p = z.object({ type: z.enum(['car', 'motorcycle']), brand: z.string().max(60), model: z.string().max(60), registration_no: z.string().max(30) })
    .safeParse({ type: fd.get('type'), brand: str(fd, 'brand'), model: str(fd, 'model'), registration_no: str(fd, 'registration_no') });
  if (!p.success) back('Choose a vehicle type.', true);
  else { const { error } = await db.from('vehicles').insert({ ...p.data, customer_id: user.id }); revalidatePath('/account'); back(error ? 'Could not save vehicle.' : 'Vehicle saved.', !!error); }
}
export async function deleteVehicle(fd: FormData) {
  const { db } = await ctx(); await db.from('vehicles').delete().eq('id', str(fd, 'id')); revalidatePath('/account'); back('Vehicle removed.');
}
export async function addAddress(fd: FormData) {
  const { db, user } = await ctx();
  const p = z.object({ label: z.string().min(1).max(40), kind: z.enum(['home', 'office', 'other']), address: z.string().min(5).max(300), area_id: z.string().uuid().nullable(), map_link: z.string().url().max(500).nullable() })
    .safeParse({ label: str(fd, 'label'), kind: fd.get('kind'), address: str(fd, 'address'), area_id: str(fd, 'area_id') || null, map_link: str(fd, 'map_link') || null });
  if (!p.success) back('Enter a label and a full address (and a valid map link if provided).', true);
  else { const { error } = await db.from('customer_addresses').insert({ ...p.data, customer_id: user.id }); revalidatePath('/account'); back(error ? 'Could not save address.' : 'Address saved.', !!error); }
}
export async function deleteAddress(fd: FormData) {
  const { db } = await ctx(); await db.from('customer_addresses').delete().eq('id', str(fd, 'id')); revalidatePath('/account'); back('Address removed.');
}
export async function markNotificationsRead() {
  const { db, user } = await ctx();
  await db.from('notifications').update({ read_at: new Date().toISOString() }).eq('user_id', user.id).is('read_at', null);
  revalidatePath('/account'); redirect('/account');
}

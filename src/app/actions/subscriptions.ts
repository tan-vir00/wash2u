'use server';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import type { FormState } from '@/components/Form';

export async function purchasePlan(_: FormState, fd: FormData): Promise<FormState> {
  const db = createClient();
  if (!db) return { error: 'Service is not configured yet.' };
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect('/login?next=/subscription');
  const plan = String(fd.get('plan') ?? ''), vehicle = String(fd.get('vehicle') ?? '');
  if (!['car', 'motorcycle'].includes(vehicle)) return { error: 'Choose a vehicle type.' };
  const { error } = await db.rpc('purchase_subscription', { p_plan: plan, p_vehicle: vehicle });
  if (error) return { error: error.message };
  redirect('/account?subscribed=1#subscriptions');
}

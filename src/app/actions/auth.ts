'use server';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { loginSchema, registerSchema, flat } from '@/lib/validation';
import type { FormState } from '@/components/Form';

const safeNext = (n: FormDataEntryValue | null) => { const s = String(n ?? ''); return s.startsWith('/') && !s.startsWith('//') ? s : '/account'; };

export async function login(_: FormState, fd: FormData): Promise<FormState> {
  const p = loginSchema.safeParse({ email: fd.get('email'), password: fd.get('password') });
  if (!p.success) return { error: 'Enter your email and password.', fields: flat(p.error) };
  const db = createClient(); if (!db) return { error: 'Service is not configured yet.' };
  const { error } = await db.auth.signInWithPassword(p.data);
  if (error) return { error: 'Incorrect email or password.' };
  const { data: { user } } = await db.auth.getUser();
  const { data: prof } = user ? await db.from('users').select('role').eq('id', user.id).single() : { data: null };
  const next = safeNext(fd.get('next'));
  redirect(prof?.role === 'admin' && next === '/account' ? '/admin' : next);
}

export async function register(_: FormState, fd: FormData): Promise<FormState> {
  const p = registerSchema.safeParse({ full_name: fd.get('full_name'), email: fd.get('email'), phone: fd.get('phone'), password: fd.get('password') });
  if (!p.success) return { error: 'Please fix the highlighted fields.', fields: flat(p.error) };
  const db = createClient(); if (!db) return { error: 'Service is not configured yet.' };
  const { data, error } = await db.auth.signUp({ email: p.data.email, password: p.data.password, options: { data: { full_name: p.data.full_name, phone: p.data.phone } } });
  if (error) return { error: error.message };
  if (!data.session) return { ok: 'Account created. Check your email to confirm your address, then log in.' };
  redirect(safeNext(fd.get('next')));
}

export async function logout() {
  const db = createClient(); await db?.auth.signOut();
  redirect('/');
}

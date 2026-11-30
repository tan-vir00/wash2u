import { createClient } from './supabase/server';
import type { Service, Addon, Area, Plan, PublicSettings, Review } from './types';

/** All reads go through the user-scoped client, so RLS decides what is visible. Empty arrays when Supabase is not configured. */
export async function getServices(): Promise<Service[]> {
  const db = createClient(); if (!db) return [];
  const { data } = await db.from('services').select('*').eq('active', true).order('sort_order').order('price');
  return (data ?? []).map((s) => ({ ...s, price: Number(s.price) })) as Service[];
}
export async function getAddons(): Promise<Addon[]> {
  const db = createClient(); if (!db) return [];
  const { data } = await db.from('service_addons').select('*').eq('active', true).order('sort_order');
  return (data ?? []).map((s) => ({ ...s, price: Number(s.price) })) as Addon[];
}
export async function getAreas(): Promise<Area[]> {
  const db = createClient(); if (!db) return [];
  const { data } = await db.from('service_areas').select('*').eq('active', true).order('name');
  return (data ?? []) as Area[];
}
export async function getPlans(): Promise<Plan[]> {
  const db = createClient(); if (!db) return [];
  const { data } = await db.from('subscription_plans').select('*').eq('active', true).order('sort_order').order('price');
  return (data ?? []).map((p) => ({ ...p, price: Number(p.price) })) as Plan[];
}
export async function getSettings(): Promise<PublicSettings> {
  const db = createClient(); if (!db) return {};
  const { data } = await db.rpc('get_public_settings');
  return (data ?? {}) as PublicSettings;
}
export async function getReviews(): Promise<Review[]> {
  const db = createClient(); if (!db) return [];
  const { data } = await db.from('public_reviews').select('*').order('created_at', { ascending: false }).limit(6);
  return (data ?? []) as Review[];
}
export async function getSessionUser() {
  const db = createClient(); if (!db) return null;
  const { data: { user } } = await db.auth.getUser();
  if (!user) return null;
  const { data: profile } = await db.from('users').select('id, full_name, phone, email, role').eq('id', user.id).single();
  return profile as { id: string; full_name: string; phone: string | null; email: string | null; role: 'customer' | 'cleaner' | 'admin' } | null;
}
export const startingPrice = (services: Service[], vt: 'car' | 'motorcycle') => {
  const p = services.filter((s) => s.vehicle_types.includes(vt)).map((s) => s.price);
  return p.length ? Math.min(...p) : null;
};

/** Why is the catalog empty? Used to show a useful message instead of a silent blank page. */
export async function getCatalogProblem(): Promise<string | null> {
  const db = createClient();
  if (!db) return null; // ConfigNotice covers this
  const { count, error } = await db.from('services').select('id', { count: 'exact', head: true }).eq('active', true);
  if (error) { console.error('catalog query failed:', error.code, error.message); return `Could not load services (${error.code ?? 'error'}: ${error.message}). Run supabase/migrations/004_grants.sql in the Supabase SQL editor.`; }
  if (!count) return 'No active services found. Run supabase/seed.sql, or add services in Admin → Services.';
  return null;
}

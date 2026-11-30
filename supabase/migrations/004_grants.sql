-- API access grants. Newer Supabase projects do NOT auto-expose tables created in the SQL editor to the
-- Data API, so every read returns "permission denied" and the site shows no services. Safe to run more than once.
-- Row Level Security (003) still decides which rows each role can see.
grant usage on schema public to anon, authenticated, service_role;

-- Public catalog: readable without login.
grant select on service_categories, services, service_addons, service_areas, appointment_slots,
  blocked_dates, subscription_plans, public_reviews to anon;

-- Signed-in users: RLS limits them to their own rows (and everything for admins).
grant select, insert, update, delete on all tables in schema public to authenticated;

-- Server-side code (booking API, corporate form).
grant all on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to authenticated, service_role;
grant execute on function slot_availability(date), day_availability(date, int), get_public_settings() to anon, authenticated, service_role;

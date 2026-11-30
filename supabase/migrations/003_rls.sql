-- Row Level Security. Customers see only their rows, cleaners only assigned bookings, admins everything.
-- All writes to bookings/subscriptions/reviews go through the SECURITY DEFINER functions in 002.
do $$ declare t text; begin
  for t in select unnest(array['users','customer_profiles','customer_addresses','vehicles','service_categories','services',
    'service_addons','service_areas','appointment_slots','blocked_dates','cleaners','subscription_plans','subscriptions','bookings',
    'booking_items','booking_status_history','cleaner_assignments','payments','booking_financials','reviews','corporate_inquiries',
    'notifications','admin_settings']) loop
    execute format('alter table %I enable row level security', t);
  end loop;
end $$;

-- RLS-bypassing helpers break the bookings <-> cleaner_assignments policy cycle.
create or replace function is_assigned_cleaner(p_booking uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from cleaner_assignments ca join cleaners c on c.id = ca.cleaner_id
                 where ca.booking_id = p_booking and c.user_id = auth.uid())
$$;
create or replace function owns_booking(p_booking uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from bookings b where b.id = p_booking and b.customer_id = auth.uid())
$$;

-- users
create policy users_self_read on users for select using (id = auth.uid() or is_admin());
create policy users_self_update on users for update using (id = auth.uid() or is_admin()) with check (id = auth.uid() or is_admin());
create policy users_admin_all on users for all using (is_admin()) with check (is_admin());

-- customer-owned data
create policy profiles_own on customer_profiles for all using (user_id = auth.uid() or is_admin()) with check (user_id = auth.uid());
create policy addresses_own on customer_addresses for all using (customer_id = auth.uid() or is_admin()) with check (customer_id = auth.uid());
create policy vehicles_own on vehicles for all using (customer_id = auth.uid() or is_admin()) with check (customer_id = auth.uid());

-- public catalog (active rows only) + admin full access
create policy cat_read on service_categories for select using (active or is_admin());
create policy cat_admin on service_categories for all using (is_admin()) with check (is_admin());
create policy svc_read on services for select using (active or is_admin());
create policy svc_admin on services for all using (is_admin()) with check (is_admin());
create policy addon_read on service_addons for select using (active or is_admin());
create policy addon_admin on service_addons for all using (is_admin()) with check (is_admin());
create policy area_read on service_areas for select using (active or is_admin());
create policy area_admin on service_areas for all using (is_admin()) with check (is_admin());
create policy slot_read on appointment_slots for select using (active or is_admin());
create policy slot_admin on appointment_slots for all using (is_admin()) with check (is_admin());
create policy blocked_read on blocked_dates for select using (true);
create policy blocked_admin on blocked_dates for all using (is_admin()) with check (is_admin());
create policy plan_read on subscription_plans for select using (active or is_admin());
create policy plan_admin on subscription_plans for all using (is_admin()) with check (is_admin());

-- private settings: admin only (public subset via get_public_settings())
create policy settings_admin on admin_settings for all using (is_admin()) with check (is_admin());

-- cleaners
create policy cleaners_admin on cleaners for all using (is_admin()) with check (is_admin());
create policy cleaners_self on cleaners for select using (user_id = auth.uid());

-- bookings: owner, assigned cleaner, admin. No direct customer writes.
create policy bookings_read on bookings for select using (
  customer_id = auth.uid() or is_admin() or is_assigned_cleaner(id));
create policy bookings_admin on bookings for all using (is_admin()) with check (is_admin());

create policy items_read on booking_items for select using (exists (select 1 from bookings b where b.id = booking_id));
create policy history_read on booking_status_history for select using (exists (select 1 from bookings b where b.id = booking_id));
create policy assignments_read on cleaner_assignments for select using (
  is_admin() or exists (select 1 from cleaners c where c.id = cleaner_id and c.user_id = auth.uid())
  or owns_booking(booking_id));
create policy assignments_admin on cleaner_assignments for all using (is_admin()) with check (is_admin());

-- subscriptions & payments
create policy subs_read on subscriptions for select using (customer_id = auth.uid() or is_admin());
create policy subs_admin on subscriptions for all using (is_admin()) with check (is_admin());
create policy pay_read on payments for select using (
  is_admin()
  or exists (select 1 from bookings b where b.id = booking_id and b.customer_id = auth.uid())
  or exists (select 1 from subscriptions s where s.id = subscription_id and s.customer_id = auth.uid()));
create policy pay_admin on payments for all using (is_admin()) with check (is_admin());

-- financials: admin only (cleaners/customers never see commission data)
create policy fin_admin on booking_financials for all using (is_admin()) with check (is_admin());

-- reviews: owner reads own; admin moderates; public sees visible ones via public_reviews view
create policy reviews_read on reviews for select using (customer_id = auth.uid() or is_admin());
create policy reviews_admin on reviews for all using (is_admin()) with check (is_admin());

-- corporate inquiries: inserted server-side only; admin reads/updates
create policy corp_admin on corporate_inquiries for all using (is_admin()) with check (is_admin());

-- notifications
create policy notif_user_read on notifications for select using ((audience = 'user' and user_id = auth.uid()) or (audience = 'admin' and is_admin()));
create policy notif_user_mark on notifications for update using ((audience = 'user' and user_id = auth.uid()) or (audience = 'admin' and is_admin()))
  with check ((audience = 'user' and user_id = auth.uid()) or (audience = 'admin' and is_admin()));

-- public, anonymised testimonials (first name only, visible reviews only)
create view public_reviews as
  select r.id, r.rating, r.comment, split_part(u.full_name, ' ', 1) as first_name, r.created_at
  from reviews r join users u on u.id = r.customer_id
  where r.status = 'visible' and r.comment is not null;
grant select on public_reviews to anon, authenticated;

-- ---------- storage: public read, admin write for service images ----------
insert into storage.buckets (id, name, public) values ('service-images', 'service-images', true) on conflict (id) do nothing;
create policy "service images public read" on storage.objects for select using (bucket_id = 'service-images');
create policy "service images admin write" on storage.objects for insert with check (bucket_id = 'service-images' and is_admin());
create policy "service images admin update" on storage.objects for update using (bucket_id = 'service-images' and is_admin());
create policy "service images admin delete" on storage.objects for delete using (bucket_id = 'service-images' and is_admin());

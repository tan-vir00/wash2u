-- Business logic lives in the database so rules (capacity, pricing, commission) cannot be bypassed from the client.

-- ---------- helpers ----------
create or replace function is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from users u where u.id = auth.uid() and u.role = 'admin')
$$;

create or replace function setting_int(p_key text, p_default int) returns int
language sql stable security definer set search_path = public as $$
  select coalesce((select (s.value #>> '{}')::int from admin_settings s where s.key = p_key), p_default)
$$;
create or replace function setting_num(p_key text, p_default numeric) returns numeric
language sql stable security definer set search_path = public as $$
  select coalesce((select (s.value #>> '{}')::numeric from admin_settings s where s.key = p_key), p_default)
$$;
create or replace function setting_bool(p_key text, p_default boolean) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select (s.value #>> '{}')::boolean from admin_settings s where s.key = p_key), p_default)
$$;

-- Only whitelisted keys are public. Commission rate and anything else stays private.
create or replace function get_public_settings() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_object_agg(s.key, s.value), '{}'::jsonb)
  from admin_settings s
  where s.key in ('cod_enabled','support_phone','support_email','whatsapp_number','business_address',
                  'booking_window_days','cancel_cutoff_hours','hero_image_url','business_hours_text','facebook_url')
$$;

create or replace function push_user_notification(p_user uuid, p_booking uuid, p_type text, p_title text, p_body text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_user is not null then
    insert into notifications(audience, user_id, booking_id, type, title, body) values ('user', p_user, p_booking, p_type, p_title, p_body);
  end if;
end $$;

create or replace function push_admin_notification(p_booking uuid, p_type text, p_title text, p_body text)
returns void language plpgsql security definer set search_path = public as $$
begin
  insert into notifications(audience, booking_id, type, title, body) values ('admin', p_booking, p_type, p_title, p_body);
end $$;

-- ---------- auth bootstrap ----------
create or replace function handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into users(id, role, full_name, phone, email)
  values (new.id, 'customer', coalesce(new.raw_user_meta_data->>'full_name',''), nullif(new.raw_user_meta_data->>'phone',''), new.email)
  on conflict (id) do nothing;
  insert into customer_profiles(user_id) values (new.id) on conflict do nothing;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function handle_new_user();

-- A signed-in non-admin can never change a role (including their own).
create or replace function prevent_role_change() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.role is distinct from old.role and auth.uid() is not null and not is_admin() then
    raise exception 'role change not permitted' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger users_role_guard before update on users for each row execute function prevent_role_change();

-- ---------- availability ----------
-- Times are Asia/Dhaka. A slot is bookable when: date inside window, not blocked, weekday has the slot,
-- capacity remains, daily maximum not reached, and the start is far enough in the future.
create or replace function slot_availability(p_date date)
returns table (slot_id uuid, start_time time, end_time time, capacity int, booked int, remaining int, available boolean)
language plpgsql stable security definer set search_path = public as $$
declare
  v_now timestamp := (now() at time zone 'Asia/Dhaka');
  v_lead int := setting_int('min_lead_minutes', 60);
  v_window int := setting_int('booking_window_days', 30);
  v_daily int := setting_int('max_daily_bookings', 0);
  v_day_total int;
begin
  if p_date < v_now::date or p_date > v_now::date + v_window then return; end if;
  if exists (select 1 from blocked_dates bd where bd.date = p_date) then return; end if;
  select count(*) into v_day_total from bookings bk where bk.service_date = p_date and bk.status <> 'cancelled';
  return query
    select s.id, s.start_time, s.end_time, s.capacity,
           coalesce(c.cnt, 0)::int,
           greatest(s.capacity - coalesce(c.cnt, 0), 0)::int,
           (s.capacity - coalesce(c.cnt, 0) > 0
             and (v_daily = 0 or v_day_total < v_daily)
             and (p_date::timestamp + s.start_time) > v_now + make_interval(mins => v_lead))
    from appointment_slots s
    left join (select bk.slot_id as sid, count(*) as cnt from bookings bk
               where bk.service_date = p_date and bk.status <> 'cancelled' group by bk.slot_id) c on c.sid = s.id
    where s.active and s.weekday = extract(dow from p_date)::int
    order by s.start_time;
end $$;

-- Per-day count of open slots, used to disable unavailable dates in the booking calendar.
create or replace function day_availability(p_from date, p_days int)
returns table (day date, open_slots int)
language sql stable security definer set search_path = public as $$
  select d::date, (select count(*) from slot_availability(d::date) a where a.available)::int
  from generate_series(p_from, p_from + (least(greatest(p_days, 1), 60) - 1), interval '1 day') d
$$;

-- ---------- create booking (service_role only; the API route supplies the verified customer id) ----------
create or replace function create_booking(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_customer uuid := nullif(p->>'customer_id','')::uuid;
  v_name text := btrim(coalesce(p->>'customer_name',''));
  v_phone text := regexp_replace(coalesce(p->>'customer_phone',''), '[\s-]', '', 'g');
  v_vtype vehicle_type := (p->>'vehicle_type')::vehicle_type;
  v_date date := (p->>'service_date')::date;
  v_slot uuid := (p->>'slot_id')::uuid;
  v_alt uuid := nullif(p->>'alt_slot_id','')::uuid;
  v_area uuid := (p->>'area_id')::uuid;
  v_method payment_method := coalesce(nullif(p->>'payment_method',''), 'cash_on_service')::payment_method;
  v_sub_id uuid := nullif(p->>'subscription_id','')::uuid;
  v_service_id uuid := nullif(p->>'service_id','')::uuid;
  v_service services%rowtype;
  v_sub subscriptions%rowtype;
  v_plan subscription_plans%rowtype;
  v_addon_ids uuid[];
  v_addon_count int;
  v_addon_total numeric(10,2);
  v_subtotal numeric(10,2);
  v_discount numeric(10,2) := 0;
  v_avail record;
  v_ref text;
  v_id uuid;
  v_tries int := 0;
begin
  if length(v_name) < 2 then raise exception 'Name is required'; end if;
  if v_phone !~ '^(\+?88)?01[3-9][0-9]{8}$' then raise exception 'Enter a valid Bangladesh mobile number'; end if;
  if length(btrim(coalesce(p->>'address',''))) < 5 then raise exception 'Service address is required'; end if;

  if v_method <> 'cash_on_service' then raise exception 'Online payment is not available yet'; end if;
  if not setting_bool('cod_enabled', false) then raise exception 'Cash on service is currently disabled'; end if;

  if not exists (select 1 from service_areas a where a.id = v_area and a.active) then
    raise exception 'We do not serve this area yet';
  end if;

  if v_sub_id is not null then
    if v_customer is null then raise exception 'Sign in to use a subscription'; end if;
    select * into v_sub from subscriptions s where s.id = v_sub_id and s.customer_id = v_customer for update;
    if not found then raise exception 'Subscription not found'; end if;
    if v_sub.status <> 'active' or v_date < v_sub.starts_on or v_date > v_sub.expires_on then
      raise exception 'Subscription is not active on the selected date'; end if;
    if v_sub.washes_used >= v_sub.washes_total then raise exception 'No washes left on this subscription'; end if;
    if v_sub.vehicle_type <> v_vtype then raise exception 'Subscription does not cover this vehicle type'; end if;
    select * into v_plan from subscription_plans pl where pl.id = v_sub.plan_id;
    v_service_id := v_plan.service_id;
  end if;

  select * into v_service from services sv where sv.id = v_service_id and sv.active and v_vtype = any (sv.vehicle_types);
  if not found then raise exception 'Selected service is not available for this vehicle'; end if;

  select coalesce(array_agg(distinct x::uuid), '{}') into v_addon_ids
  from jsonb_array_elements_text(coalesce(p->'addon_ids', '[]'::jsonb)) x;
  select count(*), coalesce(sum(ad.price), 0) into v_addon_count, v_addon_total
  from service_addons ad where ad.id = any (v_addon_ids) and ad.active and v_vtype = any (ad.vehicle_types);
  if v_addon_count <> cardinality(v_addon_ids) then raise exception 'An additional service is not available'; end if;

  -- serialise capacity checks per day
  perform pg_advisory_xact_lock(hashtext('w2y-day-' || v_date::text));
  select * into v_avail from slot_availability(v_date) a where a.slot_id = v_slot;
  if not found or not v_avail.available then raise exception 'Selected time slot is not available'; end if;
  if v_alt is not null and not exists (select 1 from appointment_slots s where s.id = v_alt and s.active) then
    raise exception 'Alternative slot is invalid'; end if;

  v_subtotal := v_service.price + v_addon_total;
  if v_sub_id is not null then v_discount := v_service.price; end if;

  loop
    v_ref := 'W2Y-' || to_char(now() at time zone 'Asia/Dhaka', 'YYMMDD') || '-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));
    exit when not exists (select 1 from bookings b where b.reference = v_ref);
    v_tries := v_tries + 1;
    if v_tries > 10 then raise exception 'Could not allocate booking reference'; end if;
  end loop;

  insert into bookings(reference, customer_id, customer_name, customer_phone, customer_email, vehicle_type, vehicle_brand,
    vehicle_model, registration_no, location_kind, address, area_id, map_link, instructions, service_date, slot_id, alt_slot_id,
    payment_method, subtotal, discount, total, subscription_id)
  values (v_ref, v_customer, v_name, v_phone, nullif(btrim(coalesce(p->>'customer_email','')), ''), v_vtype,
    nullif(btrim(coalesce(p->>'vehicle_brand','')), ''), nullif(btrim(coalesce(p->>'vehicle_model','')), ''),
    nullif(btrim(coalesce(p->>'registration_no','')), ''), coalesce(nullif(p->>'location_kind',''), 'home')::location_kind,
    btrim(p->>'address'), v_area, nullif(btrim(coalesce(p->>'map_link','')), ''), nullif(btrim(coalesce(p->>'instructions','')), ''),
    v_date, v_slot, v_alt, v_method, v_subtotal, v_discount, v_subtotal - v_discount, v_sub_id)
  returning id into v_id;

  insert into booking_items(booking_id, kind, service_id, name, unit_price) values (v_id, 'service', v_service.id, v_service.name, v_service.price);
  insert into booking_items(booking_id, kind, addon_id, name, unit_price)
    select v_id, 'addon', ad.id, ad.name, ad.price from service_addons ad where ad.id = any (v_addon_ids);

  if v_sub_id is not null then update subscriptions set washes_used = washes_used + 1 where id = v_sub_id; end if;

  insert into booking_status_history(booking_id, status, note, changed_by) values (v_id, 'pending', 'Booking received', v_customer);
  perform push_admin_notification(v_id, 'booking_received', 'New booking ' || v_ref, v_name || ' - ' || v_service.name || ' on ' || v_date::text);
  perform push_user_notification(v_customer, v_id, 'booking_received', 'Booking received', 'Your booking ' || v_ref || ' is pending confirmation.');

  return jsonb_build_object('id', v_id, 'reference', v_ref);
end $$;

-- ---------- status management ----------
create or replace function _cancel_booking(b bookings, p_note text, p_by uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  update bookings set status = 'cancelled', cancel_reason = p_note where id = b.id;
  if b.subscription_id is not null then
    update subscriptions set washes_used = greatest(washes_used - 1, 0) where id = b.subscription_id;
  end if;
  insert into booking_status_history(booking_id, status, note, changed_by) values (b.id, 'cancelled', p_note, p_by);
  perform push_user_notification(b.customer_id, b.id, 'booking_cancelled', 'Booking cancelled', 'Booking ' || b.reference || ' was cancelled.');
end $$;

create or replace function update_booking_status(p_booking uuid, p_status booking_status, p_note text default null)
returns void language plpgsql security definer set search_path = public as $$
declare
  b bookings%rowtype;
  v_ok boolean;
  v_rate numeric;
  v_comm numeric(10,2);
begin
  if not is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  select * into b from bookings where id = p_booking for update;
  if not found then raise exception 'Booking not found'; end if;

  v_ok := case b.status
    when 'pending' then p_status in ('confirmed', 'cancelled')
    when 'confirmed' then p_status = 'cancelled'            -- 'assigned' is set by assign_cleaner
    when 'assigned' then p_status in ('on_the_way', 'cancelled')
    when 'on_the_way' then p_status in ('in_progress', 'cancelled')
    when 'in_progress' then p_status in ('completed', 'cancelled')
    else false end;
  if not v_ok then raise exception 'Cannot change status from % to %', b.status, p_status; end if;

  if p_status = 'cancelled' then
    perform _cancel_booking(b, coalesce(p_note, 'Cancelled by admin'), auth.uid());
    return;
  end if;

  update bookings set status = p_status where id = b.id;
  insert into booking_status_history(booking_id, status, note, changed_by) values (b.id, p_status, p_note, auth.uid());

  if p_status = 'completed' then
    v_rate := setting_num('commission_rate', 0.20);
    v_comm := round(b.subtotal * v_rate, 2);
    insert into booking_financials(booking_id, eligible_amount, commission_rate, commission_amount, cleaner_amount)
      values (b.id, b.subtotal, v_rate, v_comm, b.subtotal - v_comm);
    -- Marking a cash booking completed records the cash collected.
    if b.total > 0 then
      update bookings set payment_status = 'paid' where id = b.id;
      insert into payments(booking_id, method, status, amount) values (b.id, b.payment_method, 'paid', b.total);
    end if;
  end if;

  perform push_user_notification(b.customer_id, b.id, 'status_' || p_status::text,
    case p_status when 'confirmed' then 'Booking confirmed' when 'completed' then 'Booking completed' else 'Status updated' end,
    'Booking ' || b.reference || ' is now ' || replace(p_status::text, '_', ' ') || '.');
end $$;

create or replace function assign_cleaner(p_booking uuid, p_cleaner uuid) returns void
language plpgsql security definer set search_path = public as $$
declare b bookings%rowtype; c cleaners%rowtype;
begin
  if not is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  select * into b from bookings where id = p_booking for update;
  if not found then raise exception 'Booking not found'; end if;
  if b.status not in ('confirmed', 'assigned') then raise exception 'Confirm the booking before assigning a cleaner'; end if;
  select * into c from cleaners where id = p_cleaner and active;
  if not found then raise exception 'Cleaner not found or inactive'; end if;

  insert into cleaner_assignments(booking_id, cleaner_id, assigned_by) values (b.id, c.id, auth.uid())
    on conflict (booking_id) do update set cleaner_id = excluded.cleaner_id, assigned_by = excluded.assigned_by, assigned_at = now();
  if b.status = 'confirmed' then update bookings set status = 'assigned' where id = b.id; end if;
  insert into booking_status_history(booking_id, status, note, changed_by) values (b.id, 'assigned', 'Assigned to ' || c.full_name, auth.uid());
  perform push_user_notification(b.customer_id, b.id, 'cleaner_assigned', 'Cleaner assigned', 'A cleaner has been assigned to booking ' || b.reference || '.');
end $$;

create or replace function reschedule_booking(p_booking uuid, p_date date, p_slot uuid, p_note text default null) returns void
language plpgsql security definer set search_path = public as $$
declare b bookings%rowtype; v_avail record;
begin
  if not is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  select * into b from bookings where id = p_booking for update;
  if not found then raise exception 'Booking not found'; end if;
  if b.status not in ('pending', 'confirmed', 'assigned') then raise exception 'This booking can no longer be rescheduled'; end if;
  if b.service_date = p_date and b.slot_id = p_slot then raise exception 'Date and slot are unchanged'; end if;
  perform pg_advisory_xact_lock(hashtext('w2y-day-' || p_date::text));
  select * into v_avail from slot_availability(p_date) a where a.slot_id = p_slot;
  if not found or not v_avail.available then raise exception 'Selected time slot is not available'; end if;
  update bookings set service_date = p_date, slot_id = p_slot where id = b.id;
  insert into booking_status_history(booking_id, status, note, changed_by)
    values (b.id, b.status, coalesce(p_note, 'Rescheduled to ' || p_date::text), auth.uid());
  perform push_user_notification(b.customer_id, b.id, 'rescheduled', 'Appointment rescheduled', 'Booking ' || b.reference || ' moved to ' || p_date::text || '.');
end $$;

create or replace function cancel_my_booking(p_booking uuid, p_reason text default null) returns void
language plpgsql security definer set search_path = public as $$
declare b bookings%rowtype; v_start timestamp;
begin
  if auth.uid() is null then raise exception 'Sign in required' using errcode = '42501'; end if;
  select * into b from bookings where id = p_booking and customer_id = auth.uid() for update;
  if not found then raise exception 'Booking not found'; end if;
  if b.status not in ('pending', 'confirmed') then raise exception 'This booking can no longer be cancelled online'; end if;
  select b.service_date + s.start_time into v_start from appointment_slots s where s.id = b.slot_id;
  if v_start - make_interval(hours => setting_int('cancel_cutoff_hours', 2)) < (now() at time zone 'Asia/Dhaka') then
    raise exception 'Too close to the appointment to cancel online. Please contact us.'; end if;
  perform _cancel_booking(b, coalesce(nullif(btrim(p_reason), ''), 'Cancelled by customer'), auth.uid());
  perform push_admin_notification(b.id, 'booking_cancelled', 'Booking ' || b.reference || ' cancelled by customer', p_reason);
end $$;

create or replace function submit_review(p_booking uuid, p_rating int, p_comment text default null) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Sign in required' using errcode = '42501'; end if;
  if not exists (select 1 from bookings b where b.id = p_booking and b.customer_id = auth.uid() and b.status = 'completed') then
    raise exception 'You can only review your own completed bookings'; end if;
  insert into reviews(booking_id, customer_id, rating, comment) values (p_booking, auth.uid(), p_rating, nullif(btrim(coalesce(p_comment, '')), ''));
exception when unique_violation then raise exception 'You already reviewed this booking';
end $$;

-- ---------- subscriptions ----------
create or replace function purchase_subscription(p_plan uuid, p_vehicle vehicle_type) returns uuid
language plpgsql security definer set search_path = public as $$
declare pl subscription_plans%rowtype; v_id uuid;
begin
  if auth.uid() is null then raise exception 'Sign in required' using errcode = '42501'; end if;
  select * into pl from subscription_plans where id = p_plan and active and p_vehicle = any (vehicle_types);
  if not found then raise exception 'Plan not available for this vehicle'; end if;
  insert into subscriptions(customer_id, plan_id, vehicle_type, price, washes_total, validity_days)
    values (auth.uid(), pl.id, p_vehicle, pl.price, pl.wash_count, pl.validity_days) returning id into v_id;
  insert into payments(subscription_id, method, status, amount) values (v_id, 'cash_on_service', 'unpaid', pl.price);
  perform push_admin_notification(null, 'subscription_requested', 'Subscription request', pl.name || ' requested');
  return v_id;
end $$;

create or replace function activate_subscription(p_sub uuid, p_payment_received boolean default false) returns void
language plpgsql security definer set search_path = public as $$
declare s subscriptions%rowtype; v_today date := (now() at time zone 'Asia/Dhaka')::date;
begin
  if not is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  select * into s from subscriptions where id = p_sub for update;
  if not found or s.status <> 'pending' then raise exception 'Only pending subscriptions can be activated'; end if;
  update subscriptions set status = 'active', starts_on = v_today, expires_on = v_today + s.validity_days where id = s.id;
  if p_payment_received then update payments set status = 'paid' where subscription_id = s.id; end if;
  perform push_user_notification(s.customer_id, null, 'subscription_active', 'Subscription active', 'Your subscription is now active.');
end $$;

create or replace function cancel_subscription(p_sub uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  update subscriptions set status = 'cancelled' where id = p_sub and status in ('pending', 'active');
end $$;

create or replace function expire_subscriptions() returns int
language plpgsql security definer set search_path = public as $$
declare r record; n int := 0; v_today date := (now() at time zone 'Asia/Dhaka')::date;
begin
  for r in update subscriptions set status = 'expired' where status = 'active' and expires_on < v_today returning id, customer_id loop
    perform push_user_notification(r.customer_id, null, 'subscription_expired', 'Subscription expired', 'Your subscription has expired.');
    n := n + 1;
  end loop;
  return n;
end $$;

-- ---------- admin reporting ----------
create or replace function admin_stats() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v jsonb;
begin
  if not is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  select jsonb_build_object(
    'total_bookings', (select count(*) from bookings),
    'pending', (select count(*) from bookings where status = 'pending'),
    'confirmed', (select count(*) from bookings where status in ('confirmed','assigned','on_the_way','in_progress')),
    'completed', (select count(*) from bookings where status = 'completed'),
    'cancelled', (select count(*) from bookings where status = 'cancelled'),
    'realized_revenue', (select coalesce(sum(total), 0) from bookings where status = 'completed'),
    'open_booking_value', (select coalesce(sum(total), 0) from bookings where status in ('pending','confirmed','assigned','on_the_way','in_progress')),
    'customers', (select count(*) from users where role = 'customer'),
    'active_subscriptions', (select count(*) from subscriptions where status = 'active'),
    'monthly', (select coalesce(jsonb_agg(m order by m.month), '[]'::jsonb) from (
        select to_char(date_trunc('month', b.created_at at time zone 'Asia/Dhaka'), 'YYYY-MM') as month,
               count(*) as bookings,
               count(*) filter (where b.status = 'completed') as completed
        from bookings b where b.created_at > now() - interval '6 months' group by 1) m)
  ) into v;
  return v;
end $$;

-- ---------- grants ----------
revoke all on function create_booking(jsonb) from public, anon, authenticated;
grant execute on function create_booking(jsonb) to service_role;
revoke all on function _cancel_booking(bookings, text, uuid) from public, anon, authenticated;
revoke all on function push_user_notification(uuid, uuid, text, text, text) from public, anon, authenticated;
revoke all on function push_admin_notification(uuid, text, text, text) from public, anon, authenticated;
grant execute on function slot_availability(date), day_availability(date, int), get_public_settings() to anon, authenticated, service_role;
grant execute on function update_booking_status(uuid, booking_status, text), assign_cleaner(uuid, uuid),
  reschedule_booking(uuid, date, uuid, text), cancel_my_booking(uuid, text), submit_review(uuid, int, text),
  purchase_subscription(uuid, vehicle_type), activate_subscription(uuid, boolean), cancel_subscription(uuid),
  expire_subscriptions(), admin_stats() to authenticated;

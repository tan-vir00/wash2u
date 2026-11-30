-- Wash2You schema. Run in Supabase SQL editor (or `supabase db push`) in order: 001, 002, 003, then seed.sql.

-- ---------- enums ----------
create type user_role as enum ('customer', 'cleaner', 'admin');
create type vehicle_type as enum ('car', 'motorcycle');
create type booking_status as enum ('pending','confirmed','assigned','on_the_way','in_progress','completed','cancelled');
create type location_kind as enum ('home', 'office', 'other');
create type payment_method as enum ('cash_on_service', 'bkash', 'nagad', 'sslcommerz');
create type payment_status as enum ('unpaid', 'pending', 'paid', 'failed', 'refunded');
create type subscription_status as enum ('pending', 'active', 'expired', 'cancelled');

-- ---------- generic ----------
create or replace function set_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

-- ---------- users / profiles ----------
create table users (
  id uuid primary key references auth.users(id) on delete cascade,
  role user_role not null default 'customer',
  full_name text not null default '',
  phone text,
  email text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger users_updated before update on users for each row execute function set_updated_at();

create table customer_profiles (
  user_id uuid primary key references users(id) on delete cascade,
  notes text,
  created_at timestamptz not null default now()
);

create table customer_addresses (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references users(id) on delete cascade,
  label text not null,
  kind location_kind not null default 'home',
  address text not null,
  area_id uuid,
  map_link text,
  created_at timestamptz not null default now()
);
create index on customer_addresses(customer_id);

create table vehicles (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references users(id) on delete cascade,
  type vehicle_type not null,
  brand text,
  model text,
  registration_no text,
  created_at timestamptz not null default now()
);
create index on vehicles(customer_id);

-- ---------- catalog ----------
create table service_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  vehicle_type vehicle_type not null,
  sort_order int not null default 0,
  active boolean not null default true
);

create table services (
  id uuid primary key default gen_random_uuid(),
  category_id uuid references service_categories(id) on delete set null,
  name text not null,
  slug text not null unique,
  description text not null default '',
  price numeric(10,2) not null check (price >= 0),
  duration_minutes int not null check (duration_minutes > 0),
  features text[] not null default '{}',
  vehicle_types vehicle_type[] not null check (cardinality(vehicle_types) > 0),
  image_url text,
  active boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on services(active, sort_order);
create trigger services_updated before update on services for each row execute function set_updated_at();

create table service_addons (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text not null default '',
  price numeric(10,2) not null check (price >= 0),
  duration_minutes int not null default 0 check (duration_minutes >= 0),
  vehicle_types vehicle_type[] not null check (cardinality(vehicle_types) > 0),
  active boolean not null default true,
  sort_order int not null default 0
);

create table service_areas (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  city text not null default 'Sylhet',
  active boolean not null default true,
  unique (city, name)
);
alter table customer_addresses add constraint customer_addresses_area_fk foreign key (area_id) references service_areas(id) on delete set null;

-- weekday: 0 = Sunday .. 6 = Saturday (Postgres extract(dow)). A weekday with no active slot is a non-working day.
create table appointment_slots (
  id uuid primary key default gen_random_uuid(),
  weekday smallint not null check (weekday between 0 and 6),
  start_time time not null,
  end_time time not null,
  capacity int not null check (capacity >= 0),
  active boolean not null default true,
  check (end_time > start_time),
  unique (weekday, start_time)
);

create table blocked_dates (
  date date primary key,
  reason text
);

-- ---------- cleaners ----------
create table cleaners (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique references users(id) on delete set null,
  full_name text not null,
  phone text not null,
  notes text,
  active boolean not null default true,
  available boolean not null default true,
  created_at timestamptz not null default now()
);

-- ---------- subscriptions ----------
create table subscription_plans (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text not null default '',
  price numeric(10,2) not null check (price >= 0),
  wash_count int not null check (wash_count > 0),
  validity_days int not null check (validity_days > 0),
  vehicle_types vehicle_type[] not null check (cardinality(vehicle_types) > 0),
  service_id uuid not null references services(id),   -- package covered by each wash
  features text[] not null default '{}',
  priority_booking boolean not null default false,
  active boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

create table subscriptions (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references users(id) on delete cascade,
  plan_id uuid not null references subscription_plans(id),
  vehicle_type vehicle_type not null,
  price numeric(10,2) not null,
  washes_total int not null,
  washes_used int not null default 0 check (washes_used >= 0 and washes_used <= washes_total),
  validity_days int not null,
  starts_on date,
  expires_on date,
  status subscription_status not null default 'pending',
  created_at timestamptz not null default now()
);
create index on subscriptions(customer_id, status);

-- ---------- bookings ----------
create table bookings (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique,
  customer_id uuid references users(id) on delete set null,
  customer_name text not null,
  customer_phone text not null,
  customer_email text,
  vehicle_type vehicle_type not null,
  vehicle_brand text,
  vehicle_model text,
  registration_no text,
  location_kind location_kind not null default 'home',
  address text not null,
  area_id uuid not null references service_areas(id),
  map_link text,
  instructions text,
  service_date date not null,
  slot_id uuid not null references appointment_slots(id),
  alt_slot_id uuid references appointment_slots(id),
  status booking_status not null default 'pending',
  payment_method payment_method not null default 'cash_on_service',
  payment_status payment_status not null default 'unpaid',
  subtotal numeric(10,2) not null check (subtotal >= 0),
  discount numeric(10,2) not null default 0 check (discount >= 0),
  total numeric(10,2) not null check (total >= 0),
  subscription_id uuid references subscriptions(id),
  cancel_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (discount <= subtotal)
);
create index on bookings(customer_id, service_date desc);
create index on bookings(service_date, slot_id) where status <> 'cancelled';
create index on bookings(status);
create trigger bookings_updated before update on bookings for each row execute function set_updated_at();

create table booking_items (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references bookings(id) on delete cascade,
  kind text not null check (kind in ('service','addon')),
  service_id uuid references services(id),
  addon_id uuid references service_addons(id),
  name text not null,
  unit_price numeric(10,2) not null check (unit_price >= 0),
  quantity int not null default 1 check (quantity > 0)
);
create index on booking_items(booking_id);

create table booking_status_history (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references bookings(id) on delete cascade,
  status booking_status not null,
  note text,
  changed_by uuid references users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index on booking_status_history(booking_id, created_at);

create table cleaner_assignments (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null unique references bookings(id) on delete cascade,
  cleaner_id uuid not null references cleaners(id),
  assigned_by uuid references users(id) on delete set null,
  assigned_at timestamptz not null default now()
);
create index on cleaner_assignments(cleaner_id);

create table payments (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid references bookings(id) on delete cascade,
  subscription_id uuid references subscriptions(id) on delete cascade,
  method payment_method not null,
  status payment_status not null default 'unpaid',
  amount numeric(10,2) not null check (amount >= 0),
  provider_ref text,                -- gateway transaction id, filled only by a real gateway callback
  created_at timestamptz not null default now(),
  check (booking_id is not null or subscription_id is not null)
);

-- Realized commission, written once when a booking is completed (rate is snapshotted).
create table booking_financials (
  booking_id uuid primary key references bookings(id) on delete cascade,
  eligible_amount numeric(10,2) not null,
  commission_rate numeric(5,4) not null,
  commission_amount numeric(10,2) not null,
  cleaner_amount numeric(10,2) not null,
  completed_at timestamptz not null default now(),
  check (commission_amount + cleaner_amount = eligible_amount)
);

create table reviews (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null unique references bookings(id) on delete cascade,
  customer_id uuid not null references users(id) on delete cascade,
  rating smallint not null check (rating between 1 and 5),
  comment text,
  status text not null default 'visible' check (status in ('visible','hidden')),
  admin_response text,
  created_at timestamptz not null default now()
);

create table corporate_inquiries (
  id uuid primary key default gen_random_uuid(),
  company_name text not null,
  contact_person text not null,
  phone text not null,
  email text,
  address text not null,
  vehicle_count int not null check (vehicle_count > 0),
  vehicle_categories text[] not null default '{}',
  frequency text,
  requirements text,
  status text not null default 'new' check (status in ('new','contacted','quoted','won','lost')),
  admin_notes text,
  created_at timestamptz not null default now()
);

-- delivery_status is only ever 'sent' after a provider confirms; in-app rows are 'in_app'.
create table notifications (
  id uuid primary key default gen_random_uuid(),
  audience text not null check (audience in ('admin','user')),
  user_id uuid references users(id) on delete cascade,
  booking_id uuid references bookings(id) on delete cascade,
  type text not null,
  title text not null,
  body text,
  channel text not null default 'in_app' check (channel in ('in_app','sms','whatsapp','email')),
  delivery_status text not null default 'in_app' check (delivery_status in ('in_app','queued','sent','failed')),
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index on notifications(user_id, created_at desc);
create index on notifications(audience, created_at desc);

create table admin_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);

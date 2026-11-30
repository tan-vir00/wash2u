-- Sensible, fully editable defaults. Prices other than the two specified reference prices are placeholders:
-- Basic Motorcycle Wash 150 and Basic Exterior Wash (car) 500 come from the business plan; every other
-- price below is a PLACEHOLDER the owner must set in Admin > Services before launch (they are inactive until priced).
insert into admin_settings(key, value) values
  ('commission_rate', '0.20'), ('cod_enabled', 'true'), ('min_lead_minutes', '60'), ('booking_window_days', '30'),
  ('max_daily_bookings', '0'), ('cancel_cutoff_hours', '2'), ('business_hours_text', '"Set your business hours in Admin > Schedule"')
on conflict (key) do nothing;

insert into service_categories(name, slug, vehicle_type, sort_order) values
  ('Car cleaning','car','car',1), ('Motorcycle cleaning','motorcycle','motorcycle',2) on conflict do nothing;

insert into service_areas(name, city, active) values ('Zindabazar','Sylhet',false), ('Amberkhana','Sylhet',false), ('Subid Bazar','Sylhet',false), ('Upashahar','Sylhet',false)
  on conflict do nothing;  -- inactive until the owner activates the areas actually served

-- Specified prices (active)
insert into services(category_id, name, slug, description, price, duration_minutes, features, vehicle_types, sort_order, active)
select c.id, 'Basic Motorcycle Wash', 'basic-motorcycle-wash', 'Exterior wash and dry for your motorcycle.', 150, 30,
  array['Exterior wash','Chain and wheel rinse','Dry and wipe'], array['motorcycle']::vehicle_type[], 1, true
from service_categories c where c.slug = 'motorcycle'
on conflict (slug) do nothing;
insert into services(category_id, name, slug, description, price, duration_minutes, features, vehicle_types, sort_order, active)
select c.id, 'Basic Exterior Wash', 'basic-exterior-wash', 'Complete exterior wash, wheels and glass.', 500, 45,
  array['Exterior foam wash','Wheel and tyre clean','Exterior glass','Dry and wipe'], array['car']::vehicle_type[], 1, true
from service_categories c where c.slug = 'car'
on conflict (slug) do nothing;

-- Unpriced packages: seeded INACTIVE at price 0 so no invented price is ever shown to customers.
insert into services(category_id, name, slug, description, price, duration_minutes, features, vehicle_types, sort_order, active)
select c.id, v.name, v.slug, v.descr, 0, v.dur, v.feats, v.vt, v.ord, false
from (values
  ('car','Interior Cleaning','interior-cleaning','Interior vacuuming and surface cleaning.',60,array['Interior vacuuming','Dashboard cleaning','Interior glass'],array['car']::vehicle_type[],2),
  ('car','Premium Full Cleaning','premium-full-cleaning','Exterior and interior deep clean.',120,array['Seat cleaning','Dashboard cleaning','Interior vacuuming','Glass cleaning','Deep interior cleaning','Exterior detailing'],array['car']::vehicle_type[],3),
  ('motorcycle','Premium Motorcycle Cleaning','premium-motorcycle-cleaning','Detailed motorcycle cleaning.',60,array['Exterior wash','Chain clean','Detailing'],array['motorcycle']::vehicle_type[],2)
) as v(cat, name, slug, descr, dur, feats, vt, ord)
join service_categories c on c.slug = v.cat
on conflict (slug) do nothing;

-- Placeholder working hours Sat-Thu 09:00-17:00 in 2-hour slots, capacity 2: EDIT in Admin > Schedule.
insert into appointment_slots(weekday, start_time, end_time, capacity)
select d, t, t + interval '2 hours', 2 from generate_series(0,6) d, unnest(array['09:00','11:00','13:00','15:00']::time[]) t
where d <> 5 on conflict do nothing;

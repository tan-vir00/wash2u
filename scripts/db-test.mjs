// Runs the SQL migrations against an in-memory Postgres (PGlite) with a minimal Supabase stub,
// then exercises booking, capacity, commission and RLS rules. Usage: npm run test:db
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';

const db = new PGlite();
const sql = (f) => readFileSync(new URL(`../supabase/${f}`, import.meta.url), 'utf8');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) { pass++; console.log('  ok  ', m); } else { fail++; console.log('  FAIL', m); } };
const q = async (s, p) => (await db.query(s, p)).rows;
const throws = async (s, p) => { try { await db.query(s, p); return null; } catch (e) { return e.message; } };
const as = async (role, uid) => {
  await db.exec('reset role');
  await db.exec(`select set_config('request.jwt.claim.sub', '${uid ?? ''}', false)`);
  if (role) await db.exec(`set role ${role}`);
};

await db.exec(`
  create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
  create schema auth; create schema storage;
  create table auth.users (id uuid primary key default gen_random_uuid(), email text, raw_user_meta_data jsonb default '{}');
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  create table storage.buckets (id text primary key, name text, public boolean);
  create table storage.objects (id uuid default gen_random_uuid(), bucket_id text, name text);
  alter table storage.objects enable row level security;
`);
for (const f of ['migrations/001_schema.sql', 'migrations/002_functions.sql', 'migrations/003_rls.sql', 'seed.sql']) await db.exec(sql(f));
// Without 004 (fresh Supabase project with auto-expose off) the public site cannot read services at all.
await as('anon');
ok((await throws(`select * from services`))?.includes('permission denied'), 'before 004_grants: anon cannot read services (reproduces the empty site)');
await as(null);
await db.exec(sql('migrations/004_grants.sql'));
await db.exec(sql('migrations/004_grants.sql')); // idempotent
await db.exec(`revoke execute on function create_booking(jsonb) from authenticated`);
console.log('migrations applied');

const [admin] = await q(`insert into auth.users(email, raw_user_meta_data) values ('admin@x.test','{"full_name":"Admin"}') returning id`);
const [alice] = await q(`insert into auth.users(email, raw_user_meta_data) values ('alice@x.test','{"full_name":"Alice Rahman"}') returning id`);
const [bob] = await q(`insert into auth.users(email, raw_user_meta_data) values ('bob@x.test','{"full_name":"Bob"}') returning id`);
await db.exec(`update users set role='admin' where email='admin@x.test'`); // as superuser: allowed
await db.exec(`update service_areas set active = true where name in ('Zindabazar','Amberkhana')`);
await db.exec(`update services set price = 900, active = true where slug = 'premium-full-cleaning'`);
const [{ id: area }] = await q(`select id from service_areas where name='Zindabazar'`);
const [{ id: carSvc }] = await q(`select id from services where slug='basic-exterior-wash'`);
const [{ id: bikeSvc }] = await q(`select id from services where slug='basic-motorcycle-wash'`);
const [{ id: inactiveSvc }] = await q(`select id from services where slug='interior-cleaning'`);
const [{ id: addon }] = await q(`insert into service_addons(name, price, vehicle_types) values ('Tyre shine', 100, '{car}') returning id`);

// find a bookable date/slot in the next 10 days
let date, slot;
for (let i = 2; i < 12 && !slot; i++) {
  const d = (await q(`select (current_date + ${i})::text d`))[0].d;
  const r = await q(`select slot_id from slot_availability($1) where available limit 1`, [d]);
  if (r.length) { date = d; slot = r[0].slot_id; }
}
ok(!!slot, `found bookable slot ${date}`);
const base = { customer_name: 'Alice Rahman', customer_phone: '01712345678', vehicle_type: 'car', address: 'House 5, Road 2', area_id: area, service_date: date, slot_id: slot, service_id: carSvc };
const book = (o = {}, uid = null) => db.query(`select create_booking($1::jsonb) r`, [JSON.stringify({ ...base, customer_id: uid, ...o })]);

ok((await q(`select * from day_availability(current_date, 14)`)).length === 14, 'day_availability returns 14 days');
await as('service_role');
const r1 = (await book({ addon_ids: [addon] }, alice.id)).rows[0].r;
ok(/^W2Y-\d{6}-[A-F0-9]{6}$/.test(r1.reference), `reference ${r1.reference}`);
const [b1] = await q(`select * from bookings where id=$1`, [r1.id]);
ok(Number(b1.total) === 600 && b1.status === 'pending', 'price computed server-side (500 + 100 addon)');
ok((await throws(`select create_booking($1::jsonb)`, [JSON.stringify({ ...base, service_id: bikeSvc })]))?.includes('not available for this vehicle'), 'motorcycle service rejected for car');
ok((await throws(`select create_booking($1::jsonb)`, [JSON.stringify({ ...base, service_id: inactiveSvc })])) !== null, 'inactive service rejected');
const [{ id: badArea }] = await q(`select id from service_areas where name='Upashahar'`);
ok((await throws(`select create_booking($1::jsonb)`, [JSON.stringify({ ...base, area_id: badArea })]))?.includes('do not serve'), 'inactive area rejected');
ok((await throws(`select create_booking($1::jsonb)`, [JSON.stringify({ ...base, customer_phone: '12345' })]))?.includes('mobile'), 'bad phone rejected');
ok((await throws(`select create_booking($1::jsonb)`, [JSON.stringify({ ...base, payment_method: 'bkash' })]))?.includes('not available yet'), 'online payment refused (no gateway)');
// capacity (seed: 2 per slot)
await book({}, null);
ok((await throws(`select create_booking($1::jsonb)`, [JSON.stringify(base)]))?.includes('not available'), 'third booking blocked by capacity 2');
await db.exec(`insert into blocked_dates(date) values ('${date}')`);
ok((await q(`select * from slot_availability($1)`, [date])).length === 0, 'blocked date returns no slots');
await db.exec(`delete from blocked_dates`);

// RLS
await as('authenticated', alice.id);
ok((await q(`select * from bookings`)).length === 1, 'alice sees only her booking');
ok((await q(`select * from admin_settings`)).length === 0, 'alice cannot read admin_settings (commission hidden)');
ok((await throws(`update users set role='admin' where id='${alice.id}'`)) !== null, 'role escalation blocked');
ok((await throws(`insert into bookings(reference,customer_name,customer_phone,vehicle_type,address,area_id,service_date,slot_id,subtotal,total) values ('X','a','b','car','c','${area}','${date}','${slot}',0,0)`)) !== null, 'direct booking insert blocked');
ok((await throws(`select update_booking_status('${r1.id}','confirmed')`))?.includes('forbidden'), 'customer cannot change status');
ok((await q(`select public.get_public_settings() s`))[0].s.commission_rate === undefined, 'public settings omit commission');
await as('authenticated', bob.id);
ok((await q(`select * from bookings`)).length === 0, 'bob sees none of alice bookings');
await as('anon');
ok((await q(`select * from services where active`)).length >= 2, 'anon reads active services');
ok((await throws(`select * from users`))?.includes('permission') || (await q(`select * from users`)).length === 0, 'anon cannot read users');

// admin flow + commission
await as('authenticated', admin.id);
const [cl] = await q(`insert into cleaners(full_name, phone) values ('Karim','01800000000') returning id`);
ok((await throws(`select assign_cleaner('${r1.id}','${cl.id}')`))?.includes('Confirm'), 'cannot assign before confirm');
await db.exec(`select update_booking_status('${r1.id}','confirmed')`);
await db.exec(`select assign_cleaner('${r1.id}','${cl.id}')`);
ok((await q(`select status from bookings where id='${r1.id}'`))[0].status === 'assigned', 'assigned');
ok((await throws(`select update_booking_status('${r1.id}','completed')`))?.includes('Cannot change'), 'cannot skip to completed');
await as('authenticated', alice.id);
ok((await q(`select * from booking_financials`)).length === 0, 'customer cannot read financials');
await as('authenticated', admin.id);
for (const s of ['on_the_way', 'in_progress', 'completed']) await db.exec(`select update_booking_status('${r1.id}','${s}')`);
const [fin] = await q(`select * from booking_financials where booking_id='${r1.id}'`);
ok(Number(fin.commission_amount) === 120 && Number(fin.cleaner_amount) === 480, `completed 600 => commission 120 / cleaner 480`);
ok((await q(`select payment_status from bookings where id='${r1.id}'`))[0].payment_status === 'paid', 'cash booking marked paid on completion');
const st = (await q(`select admin_stats() s`))[0].s;
ok(st.completed === 1 && Number(st.realized_revenue) === 600, 'admin_stats counts only completed revenue');

// review + cancel + reschedule
await as('authenticated', alice.id);
await db.exec(`select submit_review('${r1.id}', 5, 'Great')`);
ok((await throws(`select submit_review('${r1.id}', 4, 'again')`))?.includes('already'), 'duplicate review blocked');
await as('anon');
ok((await q(`select first_name from public_reviews`))[0].first_name === 'Alice', 'public review exposes first name only');
await as('service_role');
const open0 = await q(`select slot_id from slot_availability($1) where available`, [date]);
const r2 = (await book({ slot_id: open0[0].slot_id }, alice.id)).rows[0].r;
await as('authenticated', alice.id);
await db.exec(`select cancel_my_booking('${r2.id}','changed mind')`);
await as('authenticated', admin.id);
ok((await q(`select count(*)::int c from booking_financials`))[0].c === 1, 'cancelled booking earns no commission');
await as('service_role');
const slots = await q(`select slot_id from slot_availability($1) where available`, [date]);
const r3 = (await book({ slot_id: slots[0].slot_id }, alice.id)).rows[0].r;
await as('authenticated', admin.id);
const other = slots.find((s) => s.slot_id !== slots[0].slot_id);
ok(!!other, 'second open slot exists for reschedule');
await db.exec(`select reschedule_booking('${r3.id}', '${date}', '${other.slot_id}')`);
ok((await q(`select slot_id from bookings where id='${r3.id}'`))[0].slot_id === other.slot_id, 'admin reschedule moves booking');
ok((await throws(`select reschedule_booking('${r3.id}', '${date}', '${other.slot_id}')`))?.includes('unchanged'), 'no-op reschedule rejected');

// subscription
await db.exec(`reset role`);
const [{ id: plan }] = await q(`insert into subscription_plans(name, price, wash_count, validity_days, vehicle_types, service_id) values ('Weekly',1800,4,30,'{car}','${carSvc}') returning id`);
await as('authenticated', alice.id);
const [{ purchase_subscription: subId }] = await q(`select purchase_subscription('${plan}','car')`);
await as('service_role');
ok((await throws(`select create_booking($1::jsonb)`, [JSON.stringify({ ...base, subscription_id: subId, customer_id: alice.id })]))?.includes('not active'), 'pending subscription cannot be used');
await as('authenticated', admin.id);
await db.exec(`select activate_subscription('${subId}', true)`);
await as('service_role');
const slots2 = await q(`select slot_id from slot_availability($1) where available`, [date]);
const rs = (await book({ subscription_id: subId, slot_id: slots2[0]?.slot_id }, alice.id)).rows[0].r;
const [bs] = await q(`select total, discount, subtotal from bookings where id='${rs.id}'`);
ok(Number(bs.total) === 0 && Number(bs.discount) === 500, 'subscription wash covers the package (total 0)');
ok((await q(`select washes_used from subscriptions where id='${subId}'`))[0].washes_used === 1, 'subscription wash consumed');

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);

# Wash2You

Doorstep car and motorcycle cleaning booking platform (Sylhet first). Next.js 14 (App Router) + TypeScript + Tailwind + Supabase (Postgres, Auth, Storage).

Business rules (price lookup, capacity, coverage, commission, status transitions) live in Postgres functions (`supabase/migrations/002_functions.sql`) so they cannot be bypassed from the browser.

## Setup

1. **Supabase project**: create one at supabase.com.
2. **Run SQL** in the SQL editor, in this order: `001_schema.sql`, `002_functions.sql`, `003_rls.sql`, `004_grants.sql`, then `supabase/seed.sql`. (`004_grants.sql` is required on new Supabase projects, otherwise the site cannot read any data.)
3. **Auth settings** (Authentication → Providers → Email): decide whether to require email confirmation. Phone OTP needs an SMS provider configured in Supabase; it is not wired into the UI.
4. **Environment**: `cp .env.example .env.local` and fill the values (URL, anon key, service-role key, site URL). The service-role key is server-only; never prefix it with `NEXT_PUBLIC_`.
5. `npm install && npm run dev` → http://localhost:3000. Set the env vars **before** `npm run build`.

## Services not showing?

Open `https://YOUR-SITE/api/health`. It lists which environment variables are set and whether `services` is readable, with a hint:
- `env` shows `false` → add the variable in Vercel (Settings → Environment Variables) and **Redeploy**.
- `permission denied` error → run `supabase/migrations/004_grants.sql`.
- `rows: 0` → run `supabase/seed.sql`.

## Create the first admin

1. Register normally at `/register`.
2. In the Supabase SQL editor (runs as the database owner, so the role guard allows it):
   ```sql
   update public.users set role = 'admin' where email = 'you@example.com';
   ```
3. Log in; you land on `/admin`. A signed-in non-admin can never change a role (trigger `users_role_guard`).

## Before launch (admin → Schedule & settings / Services)

The seed deliberately invents nothing:
- Only **Basic Exterior Wash (৳500)** and **Basic Motorcycle Wash (৳150)** are active. Other packages are inactive at ৳0: set prices and tick Active.
- **Service areas** are seeded inactive: activate the ones you serve (customers cannot book outside active areas).
- **Slots** are a placeholder (Sun–Thu + Sat, 09:00–17:00, capacity 2): edit to real hours.
- Add support phone/email/WhatsApp/address; the site shows contact details only when filled in.
- Add cleaners under Cleaners. Upload service photos under Services (Supabase Storage bucket `service-images`, created by `003_rls.sql`).

## Deploy (Vercel)

1. Push to GitHub, import in Vercel (framework: Next.js).
2. Add the env vars from `.env.example` (Production + Preview).
3. Set `NEXT_PUBLIC_SITE_URL` to the final domain (used by sitemap, canonical and Open Graph URLs).
4. In Supabase → Authentication → URL configuration, add the domain as Site URL / redirect URL.

## Tests

- `npm run test:db`: applies all migrations to an in-memory Postgres (PGlite, with a minimal Supabase stub) and checks pricing, capacity, blocked dates, commission math, status transitions, subscriptions, reviews and RLS (customer isolation, hidden commission, role-escalation block, admin-only functions).
- `npm run typecheck`, `npm run lint`, `npm run build`.

### Manual checklist (run against your Supabase project)

- [ ] Guest booking: all 5 steps, booking ID shown, row visible in Admin → Bookings, admin alert created.
- [ ] Slot with capacity 2: third booking attempt for the same slot is refused; the date/slot disappears in the UI.
- [ ] Block a date → it is disabled in the calendar. Deactivate an area → it vanishes from the form and the API refuses it.
- [ ] Change a service price → public pages and new bookings use it; existing bookings keep their price.
- [ ] Admin flow: confirm → assign cleaner → on the way → in progress → completed; Finance shows commission only after completion; cancelled/pending never count.
- [ ] Customer A cannot see customer B's bookings (try `/booking/confirmation?ref=...` without phone/cookie).
- [ ] Customer cancel works before the cut-off and is refused after it.
- [ ] Review only available for own completed booking, once.
- [ ] Subscription: request → admin activates → booking with plan consumes a wash, cancellation restores it.
- [ ] `/admin` redirects non-admins; admin RPCs return `forbidden` for customers.
- [ ] Mobile (360 px): navigation, all booking steps, account page.

## Architecture notes

- `src/lib/supabase/server.ts` user-scoped client (RLS applies); `admin.ts` service-role client, used only in `/api/bookings` and the corporate form after validation.
- Booking creation goes `POST /api/bookings` → zod validation → `create_booking()` (service role only): recomputes price from the DB, checks area, slot capacity, daily maximum and lead time under a per-day advisory lock, writes items, history and notifications atomically.
- Commission: `update_booking_status(..., 'completed')` writes a `booking_financials` row with the rate in force (default 20%, admin-only setting). Subscription washes use the package value as the eligible amount.
- Guests re-open their confirmation page via an httpOnly cookie set at booking time, or by entering booking ID + phone.
- Notifications are in-app/admin rows only (`delivery_status = 'in_app'`). The `channel` and `delivery_status` columns are the integration point for SMS/WhatsApp/email; a row may only be marked `sent` after a provider confirms.
- Payments: only cash on service. `payments.provider_ref` and the `payment_method` enum are ready for bKash/Nagad/SSLCommerz, but no online payment is simulated and the API rejects other methods.

## Not built yet

Phone-OTP login UI, SMS/WhatsApp/email delivery, online payment gateways, map pin picker (a Google Maps link is collected instead), the cleaner portal UI (schema and RLS for it exist), refund handling, priority-booking enforcement (stored as a plan flag only), Bengali translations of the UI (font is loaded), photography.

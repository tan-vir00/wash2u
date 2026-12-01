# Wash2You Demo Preview

A frontend-only preview of the Wash2You doorstep car and motorcycle cleaning website for Sylhet, Bangladesh. Built with Next.js 14, React, TypeScript and Tailwind CSS.

## Run locally

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

## Demo pages

- Public website: `/`
- Customer booking flow: `/book`
- Admin preview: `/admin`
- Demo admin password: `122333`

## Demo behaviour

- The booking flow includes vehicle selection, service package selection, customer/contact details, address and area, date/time selection, review and confirmation.
- Confirmed preview bookings are saved in the browser's `localStorage` under `wash2you-demo-bookings`.
- The admin dashboard starts with sample bookings and shows any bookings created in the same browser.
- Admin can search bookings, filter by status, update booking statuses and export the visible booking data as CSV.
- Admin access uses a client-side demo password gate and a browser flag. It is not real authentication.
- Sample services, schedules, customers and financial totals are display data only.

## Deploy

This is a normal Next.js project and can be deployed to Vercel or another Next.js host. No Supabase project or `.env` file is needed for the demo routes. Build command: `npm run build`; start command: `npm run start`.

## Important demo limitations

This preview deliberately does not connect to Supabase or any backend. Bookings are stored only in the visitor's current browser and are not shared with other devices or the site owner. Admin sample data is local demo data. The password `122333` is visible in the client-side demo and is **not secure**. Do not use this build to accept real customer bookings, collect sensitive personal information, or protect production admin operations. Before launch, replace the demo flow with server-side authentication, database persistence, validation, access control and real availability/payment integrations.

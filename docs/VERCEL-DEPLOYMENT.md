# Soil Force on Vercel — booking app

This branch adds a **Next.js** app on Vercel while keeping the existing marketing site as static HTML under `public/`.

## What runs where

- **GitHub Pages (`main`)** — unchanged until this PR is merged and DNS is switched. The `CNAME` file remains for `soil-force.com` on Pages.
- **Vercel (preview / future production)** — builds Next.js; static pages are served via `next.config.ts` rewrites.

## Environment variables

Copy `.env.example` to `.env.local` for local dev. In Vercel, set the same variables for **Preview** and **Production**.

| Variable | Required | Purpose |
|----------|----------|---------|
| `POSTGRES_URL` | Yes (for bookings) | Neon Postgres connection string |
| `STRIPE_SECRET_KEY` | Yes (for checkout) | Stripe **test** secret key (`sk_test_…`) |
| `STRIPE_WEBHOOK_SECRET` | Yes (for auto-confirm) | From Stripe CLI or Dashboard webhook |
| `ADMIN_PASSWORD` | Yes (for `/admin`) | Team login password |
| `NEXT_PUBLIC_APP_URL` | Recommended | Canonical URL for Stripe redirect URLs |
| `VISIT_DEPOSIT_USD` / `NEXT_PUBLIC_VISIT_DEPOSIT_USD` | Optional | Default `50` |
| `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` | Optional (recommended) | Interactive map pin on `/book`; manual address still works if unset |
| `NEXT_PUBLIC_GA_MEASUREMENT_ID` | Optional | GA4 measurement ID (e.g. `G-…`) for `/book` and customer routes; static HTML uses a fixed ID in repo |
| `RESEND_API_KEY` | Recommended | Booking confirmation + My Bookings magic-link emails via [Resend](https://resend.com) |
| `EMAIL_FROM` | Optional | From address for Resend (default dev sender if unset) |
| `CUSTOMER_SESSION_SECRET` | Optional | Signs `sf_customer_session` cookie for `/my-bookings` |

## Google Maps (location confirmation on `/book`)

1. In [Google Cloud Console](https://console.cloud.google.com/google/maps-apis), create or select a project for Soil Force.
2. Enable these APIs for the same project:
   - **Maps JavaScript API**
   - **Places API (New)** (not the legacy Places API)
   - **Geocoding API**
3. Create an API key (Credentials → Create credentials → API key).
4. Restrict the key for production use:
   - **Application restrictions**: HTTP referrers
   - **Website restrictions** (add each):
     - `https://soil-force.vercel.app/*`
     - `https://soil-force.com/*`
     - `http://localhost:3000/*` (local dev)
   - **API restrictions**: restrict to Maps JavaScript API, Places API (New), and Geocoding API only.
5. Set `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` in Vercel (Preview and Production) and in `.env.local` for local dev.

If the key is missing, the booking form still accepts a typed address and builds/deploy without error.

## Database

Tables are created automatically on first use (`ensureSchema` in `lib/db.ts`). You can also run:

```bash
npm run db:init
```

(requires `POSTGRES_URL` in the environment.)

## Stripe (test mode)

1. Create or use a Stripe account for Soil Force.
2. Add `STRIPE_SECRET_KEY` (test) in Vercel.
3. Webhook endpoint: `https://<your-vercel-host>/api/webhooks/stripe`
   - Events: `checkout.session.completed`
   - Set `STRIPE_WEBHOOK_SECRET` in Vercel.
4. For local testing: `stripe listen --forward-to localhost:3000/api/webhooks/stripe`

Bookings stay **pending** until payment succeeds. The success page also polls Stripe once as a fallback if the webhook is delayed.

After payment, customers receive a **confirmation email** (when `RESEND_API_KEY` is set). They can also open **My Bookings** (`/my-bookings`) — passwordless sign-in via email magic link or 6-digit code.

## Admin

- URL: `/admin` (password from `ADMIN_PASSWORD`).
- Set **Full Trailer Load** price (USD) — enables pay-in-full online on `/book`; until set, customers can still book trailer jobs with the $50 deposit.
- For each confirmed booking: enter **final service total**; prepaid online amount is deducted automatically; **cash due** is shown; **mark cash collected** when service is complete.
- Appointments are **15-minute slots, 7:00–10:00 AM** Mon–Sat (see `BOOKING_*` env vars). `BOOKING_TRAVEL_BUFFER_MINUTES` (default **30**) blocks nearby slots for driving time between jobs.

Refund policy and cancellation rules are **not** defined on the marketing site; handle those operationally until business rules are added.

## Connect GitHub repo to Vercel

1. Import `guilebaldo/soil-force.com` in Vercel.
2. Framework preset: **Next.js**.
3. Deploy this branch (`cursor/vercel-booking-prepay-719f`) for preview.
4. Do **not** attach `soil-force.com` until Guilebaldo approves DNS migration.
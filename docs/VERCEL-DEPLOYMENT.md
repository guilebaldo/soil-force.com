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

## Admin

- URL: `/admin` (password from `ADMIN_PASSWORD`).
- Mark a confirmed visit **hired** and enter the **job price (USD)**. The system records:
  - Credit applied = min(deposit, job price)
  - Remaining balance = job price − credit

Refund policy and cancellation rules are **not** defined on the marketing site; handle those operationally until business rules are added.

## Connect GitHub repo to Vercel

1. Import `guilebaldo/soil-force.com` in Vercel.
2. Framework preset: **Next.js**.
3. Deploy this branch (`cursor/vercel-booking-prepay-719f`) for preview.
4. Do **not** attach `soil-force.com` until Guilebaldo approves DNS migration.
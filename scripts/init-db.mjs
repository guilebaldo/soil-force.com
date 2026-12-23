import { neon } from "@neondatabase/serverless";

const url = process.env.POSTGRES_URL ?? process.env.DATABASE_URL;
if (!url) {
  console.error("Set POSTGRES_URL or DATABASE_URL");
  process.exit(1);
}

const sql = neon(url);

await sql`
  CREATE TABLE IF NOT EXISTS reservations (
    id TEXT PRIMARY KEY,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    status TEXT NOT NULL DEFAULT 'pending_payment',
    visit_date DATE NOT NULL,
    visit_time TEXT NOT NULL,
    customer_name TEXT NOT NULL,
    customer_email TEXT NOT NULL,
    customer_phone TEXT NOT NULL,
    property_address TEXT NOT NULL,
    notes TEXT,
    deposit_cents INTEGER NOT NULL,
    stripe_checkout_session_id TEXT,
    stripe_payment_intent_id TEXT,
    hired BOOLEAN NOT NULL DEFAULT FALSE,
    job_price_cents INTEGER,
    credit_applied_cents INTEGER,
    remaining_balance_cents INTEGER,
    hired_at TIMESTAMPTZ
  )
`;

console.log("Database schema ready.");
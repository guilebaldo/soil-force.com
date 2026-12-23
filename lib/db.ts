import { neon } from "@neondatabase/serverless";
import { PENDING_PAYMENT_HOLD_MINUTES } from "./config";

export type ReservationStatus = "pending_payment" | "confirmed" | "cancelled";

export type Reservation = {
  id: string;
  created_at: string;
  updated_at: string;
  status: ReservationStatus;
  visit_date: string;
  visit_time: string;
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  property_address: string;
  latitude: number | null;
  longitude: number | null;
  notes: string | null;
  deposit_cents: number;
  stripe_checkout_session_id: string | null;
  stripe_payment_intent_id: string | null;
  hired: boolean;
  job_price_cents: number | null;
  credit_applied_cents: number | null;
  remaining_balance_cents: number | null;
  hired_at: string | null;
};

function sql() {
  const url = process.env.POSTGRES_URL ?? process.env.DATABASE_URL;
  if (!url) {
    throw new Error("POSTGRES_URL or DATABASE_URL is not configured");
  }
  return neon(url);
}

export async function ensureSchema(): Promise<void> {
  const db = sql();
  await db`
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
  await db`CREATE INDEX IF NOT EXISTS reservations_visit_date_idx ON reservations (visit_date)`;
  await db`CREATE INDEX IF NOT EXISTS reservations_status_idx ON reservations (status)`;
  await db`CREATE INDEX IF NOT EXISTS reservations_stripe_session_idx ON reservations (stripe_checkout_session_id)`;
  await db`ALTER TABLE reservations ADD COLUMN IF NOT EXISTS latitude DOUBLE PRECISION`;
  await db`ALTER TABLE reservations ADD COLUMN IF NOT EXISTS longitude DOUBLE PRECISION`;
}

export async function createReservation(input: {
  id: string;
  visitDate: string;
  visitTime: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  propertyAddress: string;
  latitude?: number | null;
  longitude?: number | null;
  notes?: string;
  depositCents: number;
}): Promise<Reservation> {
  await ensureSchema();
  const db = sql();
  const rows = await db`
    INSERT INTO reservations (
      id, visit_date, visit_time, customer_name, customer_email,
      customer_phone, property_address, latitude, longitude, notes, deposit_cents, status
    ) VALUES (
      ${input.id}, ${input.visitDate}, ${input.visitTime}, ${input.customerName},
      ${input.customerEmail}, ${input.customerPhone}, ${input.propertyAddress},
      ${input.latitude ?? null}, ${input.longitude ?? null},
      ${input.notes ?? null}, ${input.depositCents}, 'pending_payment'
    )
 returning *`;
  return mapRow(rows[0]);
}

export async function setCheckoutSession(
  id: string,
  sessionId: string
): Promise<void> {
  const db = sql();
  await db`
    UPDATE reservations
    SET stripe_checkout_session_id = ${sessionId}, updated_at = NOW()
    WHERE id = ${id}
  `;
}

export async function getReservationById(id: string): Promise<Reservation | null> {
  await ensureSchema();
  const db = sql();
  const rows = await db`SELECT * FROM reservations WHERE id = ${id} LIMIT 1`;
  return rows[0] ? mapRow(rows[0]) : null;
}

export async function getReservationByCheckoutSession(
  sessionId: string
): Promise<Reservation | null> {
  await ensureSchema();
  const db = sql();
  const rows =
    await db`SELECT * FROM reservations WHERE stripe_checkout_session_id = ${sessionId} LIMIT 1`;
  return rows[0] ? mapRow(rows[0]) : null;
}

export async function confirmReservationPayment(input: {
  id: string;
  paymentIntentId: string | null;
}): Promise<void> {
  const db = sql();
  await db`
    UPDATE reservations
    SET status = 'confirmed',
        stripe_payment_intent_id = ${input.paymentIntentId},
        updated_at = NOW()
    WHERE id = ${input.id} AND status = 'pending_payment'
  `;
}

export async function listReservations(): Promise<Reservation[]> {
  await ensureSchema();
  const db = sql();
  const rows = await db`
    SELECT * FROM reservations
    ORDER BY visit_date ASC, visit_time ASC, created_at DESC
  `;
  return rows.map(mapRow);
}

export async function markHired(input: {
  id: string;
  jobPriceCents: number;
  creditCents: number;
}): Promise<Reservation | null> {
  const remaining = Math.max(0, input.jobPriceCents - input.creditCents);
  const db = sql();
  const rows = await db`
    UPDATE reservations
    SET hired = TRUE,
        job_price_cents = ${input.jobPriceCents},
        credit_applied_cents = ${input.creditCents},
        remaining_balance_cents = ${remaining},
        hired_at = NOW(),
        updated_at = NOW()
    WHERE id = ${input.id} AND status = 'confirmed'
    RETURNING *
  `;
  return rows[0] ? mapRow(rows[0]) : null;
}

export async function getBookedSlots(
  visitDate: string
): Promise<string[]> {
  await ensureSchema();
  const db = sql();
  const rows = await db`
    SELECT visit_time FROM reservations
    WHERE visit_date = ${visitDate}::date
      AND (
        status = 'confirmed'
        OR (
          status = 'pending_payment'
          AND created_at > NOW() - make_interval(mins => ${PENDING_PAYMENT_HOLD_MINUTES})
        )
      )
  `;
  return rows.map((r) => String(r.visit_time));
}

function mapRow(row: Record<string, unknown>): Reservation {
  const visitDateRaw = row.visit_date;
  return {
    id: String(row.id),
    created_at: new Date(String(row.created_at)).toISOString(),
    updated_at: new Date(String(row.updated_at)).toISOString(),
    status: row.status as ReservationStatus,
    visit_date:
      visitDateRaw instanceof Date
        ? visitDateRaw.toISOString().slice(0, 10)
        : String(visitDateRaw).slice(0, 10),
    visit_time: String(row.visit_time),
    customer_name: String(row.customer_name),
    customer_email: String(row.customer_email),
    customer_phone: String(row.customer_phone),
    property_address: String(row.property_address),
    latitude: row.latitude != null ? Number(row.latitude) : null,
    longitude: row.longitude != null ? Number(row.longitude) : null,
    notes: row.notes != null ? String(row.notes) : null,
    deposit_cents: Number(row.deposit_cents),
    stripe_checkout_session_id: row.stripe_checkout_session_id
      ? String(row.stripe_checkout_session_id)
      : null,
    stripe_payment_intent_id: row.stripe_payment_intent_id
      ? String(row.stripe_payment_intent_id)
      : null,
    hired: Boolean(row.hired),
    job_price_cents:
      row.job_price_cents != null ? Number(row.job_price_cents) : null,
    credit_applied_cents:
      row.credit_applied_cents != null ? Number(row.credit_applied_cents) : null,
    remaining_balance_cents:
      row.remaining_balance_cents != null
        ? Number(row.remaining_balance_cents)
        : null,
    hired_at: row.hired_at
      ? new Date(row.hired_at instanceof Date ? row.hired_at : String(row.hired_at)).toISOString()
      : null,
  };
}
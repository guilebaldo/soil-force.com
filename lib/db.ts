import { randomUUID } from "crypto";
import { neon } from "@neondatabase/serverless";
import { PENDING_PAYMENT_HOLD_MINUTES } from "./config";
import type { BookingType, PaymentOption } from "./booking-types";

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
  booking_type: BookingType;
  payment_option: PaymentOption;
  quoted_total_cents: number | null;
  amount_paid_cents: number | null;
  deposit_cents: number;
  stripe_checkout_session_id: string | null;
  stripe_payment_intent_id: string | null;
  hired: boolean;
  job_price_cents: number | null;
  credit_applied_cents: number | null;
  remaining_balance_cents: number | null;
  hired_at: string | null;
  cash_collected_at: string | null;
  confirmation_email_sent_at: string | null;
};

export type CustomerLoginTokenRow = {
  id: string;
  email: string;
  magic_token_hash: string;
  code_hash: string | null;
  expires_at: string;
  used_at: string | null;
  created_at: string;
};

export type AppSettings = {
  full_trailer_price_cents: number | null;
  updated_at: string;
};

function sql() {
  const url = process.env.POSTGRES_URL ?? process.env.DATABASE_URL;
  if (!url) {
    throw new Error("POSTGRES_URL or DATABASE_URL is not configured");
  }
  return neon(url);
}

/** Postgres advisory lock key — serializes schema DDL across concurrent serverless instances. */
const SCHEMA_ADVISORY_LOCK_KEY = 90345721;

let schemaReady: Promise<void> | null = null;

async function runSchemaMigrations(): Promise<void> {
  const db = sql();
  await db.transaction([
    db`SELECT pg_advisory_xact_lock(${SCHEMA_ADVISORY_LOCK_KEY})`,
    db`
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
    `,
    db`CREATE INDEX IF NOT EXISTS reservations_visit_date_idx ON reservations (visit_date)`,
    db`CREATE INDEX IF NOT EXISTS reservations_status_idx ON reservations (status)`,
    db`CREATE INDEX IF NOT EXISTS reservations_stripe_session_idx ON reservations (stripe_checkout_session_id)`,
    db`ALTER TABLE reservations ADD COLUMN IF NOT EXISTS latitude DOUBLE PRECISION`,
    db`ALTER TABLE reservations ADD COLUMN IF NOT EXISTS longitude DOUBLE PRECISION`,
    db`ALTER TABLE reservations ADD COLUMN IF NOT EXISTS booking_type TEXT NOT NULL DEFAULT 'visit'`,
    db`ALTER TABLE reservations ADD COLUMN IF NOT EXISTS payment_option TEXT NOT NULL DEFAULT 'deposit'`,
    db`ALTER TABLE reservations ADD COLUMN IF NOT EXISTS quoted_total_cents INTEGER`,
    db`ALTER TABLE reservations ADD COLUMN IF NOT EXISTS amount_paid_cents INTEGER`,
    db`ALTER TABLE reservations ADD COLUMN IF NOT EXISTS cash_collected_at TIMESTAMPTZ`,
    db`ALTER TABLE reservations ADD COLUMN IF NOT EXISTS confirmation_email_sent_at TIMESTAMPTZ`,
    db`
      CREATE TABLE IF NOT EXISTS customer_login_tokens (
        id TEXT PRIMARY KEY,
        email TEXT NOT NULL,
        magic_token_hash TEXT NOT NULL,
        code_hash TEXT,
        expires_at TIMESTAMPTZ NOT NULL,
        used_at TIMESTAMPTZ,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `,
    db`CREATE INDEX IF NOT EXISTS customer_login_tokens_email_idx ON customer_login_tokens (email)`,
    db`CREATE INDEX IF NOT EXISTS customer_login_tokens_magic_hash_idx ON customer_login_tokens (magic_token_hash)`,
    db`
      CREATE TABLE IF NOT EXISTS app_settings (
        id TEXT PRIMARY KEY,
        full_trailer_price_cents INTEGER,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `,
    db`
      INSERT INTO app_settings (id)
      VALUES ('default')
      ON CONFLICT (id) DO NOTHING
    `,
  ]);
}

export async function ensureSchema(): Promise<void> {
  if (!schemaReady) {
    schemaReady = runSchemaMigrations().catch((err) => {
      schemaReady = null;
      throw err;
    });
  }
  await schemaReady;
}

export async function getAppSettings(): Promise<AppSettings> {
  await ensureSchema();
  const db = sql();
  const rows = await db`SELECT * FROM app_settings WHERE id = 'default' LIMIT 1`;
  const row = rows[0];
  if (!row) {
    return { full_trailer_price_cents: null, updated_at: new Date().toISOString() };
  }
  return {
    full_trailer_price_cents:
      row.full_trailer_price_cents != null ? Number(row.full_trailer_price_cents) : null,
    updated_at: new Date(String(row.updated_at)).toISOString(),
  };
}

export async function setFullTrailerPriceCents(priceCents: number | null): Promise<AppSettings> {
  await ensureSchema();
  const db = sql();
  const rows = await db`
    UPDATE app_settings
    SET full_trailer_price_cents = ${priceCents}, updated_at = NOW()
    WHERE id = 'default'
    RETURNING *
  `;
  const row = rows[0];
  return {
    full_trailer_price_cents:
      row.full_trailer_price_cents != null ? Number(row.full_trailer_price_cents) : null,
    updated_at: new Date(String(row.updated_at)).toISOString(),
  };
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
  bookingType: BookingType;
  paymentOption: PaymentOption;
  quotedTotalCents: number | null;
  checkoutCents: number;
}): Promise<Reservation> {
  await ensureSchema();
  const db = sql();
  const rows = await db`
    INSERT INTO reservations (
      id, visit_date, visit_time, customer_name, customer_email,
      customer_phone, property_address, latitude, longitude, notes,
      booking_type, payment_option, quoted_total_cents, deposit_cents, status
    ) VALUES (
      ${input.id}, ${input.visitDate}, ${input.visitTime}, ${input.customerName},
      ${input.customerEmail}, ${input.customerPhone}, ${input.propertyAddress},
      ${input.latitude ?? null}, ${input.longitude ?? null},
      ${input.notes ?? null},
      ${input.bookingType}, ${input.paymentOption}, ${input.quotedTotalCents},
      ${input.checkoutCents}, 'pending_payment'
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
  amountPaidCents: number;
}): Promise<void> {
  const db = sql();
  await db`
    UPDATE reservations
    SET status = 'confirmed',
        stripe_payment_intent_id = ${input.paymentIntentId},
        amount_paid_cents = ${input.amountPaidCents},
        updated_at = NOW()
    WHERE id = ${input.id} AND status = 'pending_payment'
  `;
}

export async function clearConfirmationEmailClaim(
  reservationId: string
): Promise<void> {
  const db = sql();
  await db`
    UPDATE reservations
    SET confirmation_email_sent_at = NULL, updated_at = NOW()
    WHERE id = ${reservationId}
  `;
}

export async function claimConfirmationEmailSend(
  reservationId: string
): Promise<Reservation | null> {
  await ensureSchema();
  const db = sql();
  const rows = await db`
    UPDATE reservations
    SET confirmation_email_sent_at = NOW(), updated_at = NOW()
    WHERE id = ${reservationId}
      AND status = 'confirmed'
      AND confirmation_email_sent_at IS NULL
    RETURNING *
  `;
  return rows[0] ? mapRow(rows[0]) : null;
}

export async function listReservationsByCustomerEmail(
  email: string
): Promise<Reservation[]> {
  await ensureSchema();
  const db = sql();
  const normalized = email.trim().toLowerCase();
  const rows = await db`
    SELECT * FROM reservations
    WHERE LOWER(customer_email) = ${normalized}
    ORDER BY visit_date DESC, visit_time DESC, created_at DESC
  `;
  return rows.map(mapRow);
}

export async function insertCustomerLoginToken(input: {
  email: string;
  magicTokenHash: string;
  codeHash: string | null;
  expiresAt: Date;
}): Promise<void> {
  await ensureSchema();
  const db = sql();
  const id = randomUUID();
  await db`
    INSERT INTO customer_login_tokens (
      id, email, magic_token_hash, code_hash, expires_at
    ) VALUES (
      ${id}, ${input.email}, ${input.magicTokenHash}, ${input.codeHash},
      ${input.expiresAt.toISOString()}
    )
  `;
}

export async function countRecentLoginTokensForEmail(email: string): Promise<number> {
  await ensureSchema();
  const db = sql();
  const rows = await db`
    SELECT COUNT(*)::int AS c FROM customer_login_tokens
    WHERE email = ${email}
      AND created_at > NOW() - INTERVAL '1 hour'
  `;
  return Number(rows[0]?.c ?? 0);
}

export async function findValidLoginTokenByMagicHash(
  hash: string
): Promise<CustomerLoginTokenRow | null> {
  await ensureSchema();
  const db = sql();
  const rows = await db`
    SELECT * FROM customer_login_tokens
    WHERE magic_token_hash = ${hash}
      AND used_at IS NULL
      AND expires_at > NOW()
    LIMIT 1
  `;
  return rows[0] ? mapLoginTokenRow(rows[0]) : null;
}

export async function findValidLoginTokenByEmailAndCodeHash(
  email: string,
  codeHash: string
): Promise<CustomerLoginTokenRow | null> {
  await ensureSchema();
  const db = sql();
  const rows = await db`
    SELECT * FROM customer_login_tokens
    WHERE email = ${email}
      AND code_hash = ${codeHash}
      AND used_at IS NULL
      AND expires_at > NOW()
    ORDER BY created_at DESC
    LIMIT 1
  `;
  return rows[0] ? mapLoginTokenRow(rows[0]) : null;
}

export async function markCustomerLoginTokenUsed(id: string): Promise<void> {
  const db = sql();
  await db`
    UPDATE customer_login_tokens
    SET used_at = NOW()
    WHERE id = ${id} AND used_at IS NULL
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

export async function updateServiceTotal(input: {
  id: string;
  serviceTotalCents: number;
}): Promise<Reservation | null> {
  const db = sql();
  const existing = await getReservationById(input.id);
  if (!existing || existing.status !== "confirmed") return null;

  const prepaid = existing.amount_paid_cents ?? existing.deposit_cents;
  const credit = Math.min(prepaid, input.serviceTotalCents);
  const remaining = Math.max(0, input.serviceTotalCents - credit);

  const rows = await db`
    UPDATE reservations
    SET job_price_cents = ${input.serviceTotalCents},
        credit_applied_cents = ${credit},
        remaining_balance_cents = ${remaining},
        updated_at = NOW()
    WHERE id = ${input.id} AND status = 'confirmed'
    RETURNING *
  `;
  return rows[0] ? mapRow(rows[0]) : null;
}

export async function markServiceCompleted(id: string): Promise<Reservation | null> {
  const db = sql();
  const rows = await db`
    UPDATE reservations
    SET hired = TRUE,
        hired_at = COALESCE(hired_at, NOW()),
        updated_at = NOW()
    WHERE id = ${id} AND status = 'confirmed'
    RETURNING *
  `;
  return rows[0] ? mapRow(rows[0]) : null;
}

export async function markCashCollected(id: string): Promise<Reservation | null> {
  const db = sql();
  const rows = await db`
    UPDATE reservations
    SET cash_collected_at = NOW(),
        hired = TRUE,
        hired_at = COALESCE(hired_at, NOW()),
        updated_at = NOW()
    WHERE id = ${id} AND status = 'confirmed'
    RETURNING *
  `;
  return rows[0] ? mapRow(rows[0]) : null;
}

/** @deprecated use updateServiceTotal — kept for compatibility */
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
  const map = await getBookedSlotsForDateRange(visitDate, visitDate);
  return map.get(visitDate) ?? [];
}

/** Active booking times grouped by visit_date (inclusive range, YYYY-MM-DD). */
export async function getBookedSlotsForDateRange(
  startDate: string,
  endDate: string
): Promise<Map<string, string[]>> {
  await ensureSchema();
  const db = sql();
  const rows = await db`
    SELECT visit_date, visit_time FROM reservations
    WHERE visit_date >= ${startDate}::date
      AND visit_date <= ${endDate}::date
      AND (
        status = 'confirmed'
        OR (
          status = 'pending_payment'
          AND created_at > NOW() - make_interval(mins => ${PENDING_PAYMENT_HOLD_MINUTES})
        )
      )
  `;
  const map = new Map<string, string[]>();
  for (const row of rows) {
    const raw = row.visit_date;
    const iso =
      raw instanceof Date
        ? raw.toISOString().slice(0, 10)
        : String(raw).slice(0, 10);
    const time = String(row.visit_time);
    const list = map.get(iso) ?? [];
    list.push(time);
    map.set(iso, list);
  }
  return map;
}

function mapRow(row: Record<string, unknown>): Reservation {
  const visitDateRaw = row.visit_date;
  const bookingTypeRaw = row.booking_type;
  const paymentOptionRaw = row.payment_option;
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
    booking_type:
      bookingTypeRaw === "full_trailer" ? "full_trailer" : "visit",
    payment_option: paymentOptionRaw === "full" ? "full" : "deposit",
    quoted_total_cents:
      row.quoted_total_cents != null ? Number(row.quoted_total_cents) : null,
    amount_paid_cents:
      row.amount_paid_cents != null ? Number(row.amount_paid_cents) : null,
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
    cash_collected_at: row.cash_collected_at
      ? new Date(
          row.cash_collected_at instanceof Date
            ? row.cash_collected_at
            : String(row.cash_collected_at)
        ).toISOString()
      : null,
    confirmation_email_sent_at: row.confirmation_email_sent_at
      ? new Date(
          row.confirmation_email_sent_at instanceof Date
            ? row.confirmation_email_sent_at
            : String(row.confirmation_email_sent_at)
        ).toISOString()
      : null,
  };
}

function mapLoginTokenRow(row: Record<string, unknown>): CustomerLoginTokenRow {
  return {
    id: String(row.id),
    email: String(row.email),
    magic_token_hash: String(row.magic_token_hash),
    code_hash: row.code_hash != null ? String(row.code_hash) : null,
    expires_at: new Date(String(row.expires_at)).toISOString(),
    used_at: row.used_at ? new Date(String(row.used_at)).toISOString() : null,
    created_at: new Date(String(row.created_at)).toISOString(),
  };
}
import { createHmac, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";

export const CUSTOMER_SESSION_COOKIE = "sf_customer_session";
const MAX_AGE_SEC = 7 * 24 * 60 * 60;

export function getCustomerSessionSecret(): string {
  return (
    process.env.CUSTOMER_SESSION_SECRET?.trim() ||
    process.env.ADMIN_SESSION_SECRET?.trim() ||
    process.env.ADMIN_PASSWORD?.trim() ||
    process.env.STRIPE_SECRET_KEY?.trim() ||
    "soil-force-dev-customer-session"
  );
}

function sign(payload: string): string {
  return createHmac("sha256", getCustomerSessionSecret())
    .update(payload)
    .digest("base64url");
}

export function createCustomerSessionToken(email: string): string {
  const normalized = email.trim().toLowerCase();
  const exp = Date.now() + MAX_AGE_SEC * 1000;
  const payload = Buffer.from(
    JSON.stringify({ email: normalized, exp }),
    "utf8"
  ).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

export function verifyCustomerSessionToken(token: string): string | null {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expected = sign(payload);
  try {
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  } catch {
    return null;
  }
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as {
      email?: string;
      exp?: number;
    };
    if (!data.email || !data.exp || Date.now() > data.exp) return null;
    return data.email;
  } catch {
    return null;
  }
}

export function customerSessionCookieOptions() {
  const secure = process.env.NODE_ENV === "production";
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure,
    path: "/",
    maxAge: MAX_AGE_SEC,
  };
}

export async function getCustomerEmailFromCookies(): Promise<string | null> {
  const jar = await cookies();
  const token = jar.get(CUSTOMER_SESSION_COOKIE)?.value;
  if (!token) return null;
  return verifyCustomerSessionToken(token);
}
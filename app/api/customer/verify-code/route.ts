import { NextRequest, NextResponse } from "next/server";
import { verifyEmailCode } from "@/lib/customer-tokens";
import {
  createCustomerSessionToken,
  customerSessionCookieOptions,
  CUSTOMER_SESSION_COOKIE,
} from "@/lib/customer-session";

export async function POST(request: NextRequest) {
  let body: { email?: string; code?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const email = body.email?.trim();
  const code = body.code?.trim();
  if (!email || !code) {
    return NextResponse.json({ error: "Email and code required" }, { status: 400 });
  }

  const verifiedEmail = await verifyEmailCode(email, code);
  if (!verifiedEmail) {
    return NextResponse.json({ error: "Invalid or expired code" }, { status: 401 });
  }

  const session = createCustomerSessionToken(verifiedEmail);
  const res = NextResponse.json({ ok: true });
  res.cookies.set(CUSTOMER_SESSION_COOKIE, session, customerSessionCookieOptions());
  return res;
}
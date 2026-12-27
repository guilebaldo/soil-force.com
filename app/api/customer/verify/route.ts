import { NextRequest, NextResponse } from "next/server";
import { verifyMagicLinkToken } from "@/lib/customer-tokens";
import {
  createCustomerSessionToken,
  customerSessionCookieOptions,
  CUSTOMER_SESSION_COOKIE,
} from "@/lib/customer-session";

export async function GET(request: NextRequest) {
  const token = request.nextUrl.searchParams.get("token");
  if (!token) {
    return NextResponse.redirect(new URL("/my-bookings?error=missing_token", request.url));
  }

  const email = await verifyMagicLinkToken(token);
  if (!email) {
    return NextResponse.redirect(new URL("/my-bookings?error=invalid_token", request.url));
  }

  const session = createCustomerSessionToken(email);
  const res = NextResponse.redirect(new URL("/my-bookings", request.url));
  res.cookies.set(CUSTOMER_SESSION_COOKIE, session, customerSessionCookieOptions());
  return res;
}
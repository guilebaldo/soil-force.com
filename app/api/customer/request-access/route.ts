import { NextRequest, NextResponse } from "next/server";
import { sendCustomerAccessEmail } from "@/lib/customer-access-email";
import { createCustomerAccessCredentials } from "@/lib/customer-tokens";

export async function POST(request: NextRequest) {
  let body: { email?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const email = body.email?.trim().toLowerCase();
  if (!email || !email.includes("@")) {
    return NextResponse.json({ error: "Valid email required" }, { status: 400 });
  }

  const creds = await createCustomerAccessCredentials(email);
  if (!creds.ok) {
    return NextResponse.json(
      { error: "Too many requests. Please wait an hour and try again." },
      { status: 429 }
    );
  }

  const sendResult = await sendCustomerAccessEmail({
    to: email,
    magicUrl: creds.magicUrl,
    code: creds.code,
  });

  if (!sendResult.sent) {
    if (sendResult.reason === "not_configured") {
      return NextResponse.json({
        ok: false,
        emailDelivery: false,
        message:
          "Email delivery isn't enabled on this server yet. Ask Soil Force to configure RESEND_API_KEY, then try again.",
      });
    }
    return NextResponse.json(
      { error: "Could not send email. Try again later." },
      { status: 503 }
    );
  }

  return NextResponse.json({
    ok: true,
    emailDelivery: true,
    message: "Check your email for a sign-in link and 6-digit code (valid 15 minutes).",
  });
}
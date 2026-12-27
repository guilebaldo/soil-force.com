export type SendEmailResult =
  | { sent: true; id?: string }
  | { sent: false; reason: "not_configured" | "send_failed"; detail?: string };

function getFromAddress(): string {
  return (
    process.env.EMAIL_FROM?.trim() ||
    "Soil Force Bookings <onboarding@resend.dev>"
  );
}

export async function sendEmail(input: {
  to: string;
  subject: string;
  html: string;
  text: string;
}): Promise<SendEmailResult> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) {
    console.warn(
      "[email] RESEND_API_KEY is not configured — skipping send to",
      input.to
    );
    return { sent: false, reason: "not_configured" };
  }

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: getFromAddress(),
        to: [input.to],
        subject: input.subject,
        html: input.html,
        text: input.text,
      }),
    });

    const data = (await res.json().catch(() => ({}))) as { id?: string; message?: string };
    if (!res.ok) {
      console.error("[email] Resend error:", res.status, data);
      return {
        sent: false,
        reason: "send_failed",
        detail: data.message ?? `HTTP ${res.status}`,
      };
    }

    return { sent: true, id: data.id };
  } catch (e) {
    const detail = e instanceof Error ? e.message : "Unknown error";
    console.error("[email] send failed:", detail);
    return { sent: false, reason: "send_failed", detail };
  }
}
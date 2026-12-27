import { createHash, randomBytes, randomInt } from "crypto";
import { getAppUrl } from "./config";
import {
  countRecentLoginTokensForEmail,
  insertCustomerLoginToken,
  markCustomerLoginTokenUsed,
  findValidLoginTokenByMagicHash,
  findValidLoginTokenByEmailAndCodeHash,
} from "./db";

const TOKEN_TTL_MINUTES = 15;
const RATE_LIMIT_PER_HOUR = 5;

export function hashToken(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

function generateMagicToken(): string {
  return randomBytes(32).toString("base64url");
}

function generateSixDigitCode(): string {
  return String(randomInt(0, 1_000_000)).padStart(6, "0");
}

export async function createCustomerAccessCredentials(email: string): Promise<
  | {
      ok: true;
      magicToken: string;
      code: string;
      magicUrl: string;
    }
  | { ok: false; reason: "rate_limited" }
> {
  const normalized = email.trim().toLowerCase();
  const recent = await countRecentLoginTokensForEmail(normalized);
  if (recent >= RATE_LIMIT_PER_HOUR) {
    return { ok: false, reason: "rate_limited" };
  }

  const magicToken = generateMagicToken();
  const code = generateSixDigitCode();
  const expiresAt = new Date(Date.now() + TOKEN_TTL_MINUTES * 60_000);

  await insertCustomerLoginToken({
    email: normalized,
    magicTokenHash: hashToken(magicToken),
    codeHash: hashToken(code),
    expiresAt,
  });

  const base = getAppUrl();
  const magicUrl = `${base}/api/customer/verify?token=${encodeURIComponent(magicToken)}`;

  return { ok: true, magicToken, code, magicUrl };
}

/** Longer-lived link for booking confirmation emails (7 days). */
export async function createConfirmationPortalMagicLink(email: string): Promise<string> {
  const magicToken = generateMagicToken();
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60_000);
  await insertCustomerLoginToken({
    email: email.trim().toLowerCase(),
    magicTokenHash: hashToken(magicToken),
    codeHash: null,
    expiresAt,
  });
  return `${getAppUrl()}/api/customer/verify?token=${encodeURIComponent(magicToken)}`;
}

export async function verifyMagicLinkToken(
  plainToken: string
): Promise<string | null> {
  const row = await findValidLoginTokenByMagicHash(hashToken(plainToken));
  if (!row) return null;
  await markCustomerLoginTokenUsed(row.id);
  return row.email;
}

export async function verifyEmailCode(
  email: string,
  code: string
): Promise<string | null> {
  const normalized = email.trim().toLowerCase();
  const row = await findValidLoginTokenByEmailAndCodeHash(
    normalized,
    hashToken(code.trim())
  );
  if (!row) return null;
  await markCustomerLoginTokenUsed(row.id);
  return row.email;
}
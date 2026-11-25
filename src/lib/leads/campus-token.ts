import { createHmac, timingSafeEqual } from "node:crypto";

/** Campuses a PGP applicant can pick on the thank-you page. */
export const CAMPUS_OPTIONS = ["gurugram", "bangalore", "not_sure"] as const;
export type CampusOption = (typeof CAMPUS_OPTIONS)[number];

const TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000;

/** Server-only key; reuses the CRM API key so there is no extra secret to manage. */
function signingKey(): string | null {
  const base = process.env.CRM_TRACK_API_KEY;
  return base ? `campus-token:${base}` : null;
}

function sign(payload: string, key: string): string {
  return createHmac("sha256", key).update(payload).digest("base64url");
}

/**
 * Opaque link from the thank-you page back to the CRM lead, so the campus
 * answer lands on the right lead without putting contact details in the URL.
 */
export function createCampusToken(leadId: string, now = Date.now()): string | null {
  const key = signingKey();
  if (!key) return null;
  const payload = Buffer.from(JSON.stringify({ lid: leadId, exp: now + TOKEN_TTL_MS })).toString(
    "base64url",
  );
  return `${payload}.${sign(payload, key)}`;
}

/** Lead id from a valid, unexpired token; null otherwise. */
export function readCampusToken(token: string, now = Date.now()): string | null {
  const key = signingKey();
  if (!key) return null;

  const [payload, signature] = token.split(".");
  if (!payload || !signature) return null;

  const expected = Buffer.from(sign(payload, key));
  const given = Buffer.from(signature);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;

  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as {
      lid?: unknown;
      exp?: unknown;
    };
    if (typeof data.lid !== "string" || typeof data.exp !== "number" || data.exp < now) {
      return null;
    }
    return data.lid;
  } catch {
    return null;
  }
}

export function isCampusOption(value: unknown): value is CampusOption {
  return CAMPUS_OPTIONS.includes(value as CampusOption);
}

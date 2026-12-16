import { createHmac, timingSafeEqual } from "node:crypto";

export const SESSION_COOKIE = "session";
export const SESSION_TTL_SECONDS = 30 * 24 * 60 * 60;

export type SessionResult =
  { status: "valid"; username: string } | { status: "missing" | "invalid" | "expired" };

function mac(secret: string, body: string): Buffer {
  return createHmac("sha256", secret).update(body).digest();
}

/** `base64url(json).base64url(hmac)`; the expiry is inside the signed payload. */
export function signSession(
  secret: string,
  username: string,
  nowSeconds: number,
  ttlSeconds = SESSION_TTL_SECONDS,
): string {
  const body = Buffer.from(JSON.stringify({ username, exp: nowSeconds + ttlSeconds })).toString(
    "base64url",
  );
  return `${body}.${mac(secret, body).toString("base64url")}`;
}

export function verifySession(
  secret: string,
  value: string | undefined,
  nowSeconds: number,
): SessionResult {
  if (!value) return { status: "missing" };
  const [body, sig, ...rest] = value.split(".");
  if (!body || !sig || rest.length > 0) return { status: "invalid" };
  const given = Buffer.from(sig, "base64url");
  const expected = mac(secret, body);
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) {
    return { status: "invalid" };
  }
  try {
    const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as {
      username?: unknown;
      exp?: unknown;
    };
    if (typeof payload.username !== "string" || typeof payload.exp !== "number") {
      return { status: "invalid" };
    }
    if (payload.exp <= nowSeconds) return { status: "expired" };
    return { status: "valid", username: payload.username };
  } catch {
    return { status: "invalid" };
  }
}

export function parseCookies(header: string | null): Record<string, string> {
  const out: Record<string, string> = {};
  for (const part of (header ?? "").split(";")) {
    const i = part.indexOf("=");
    if (i > 0) out[part.slice(0, i).trim()] = part.slice(i + 1).trim();
  }
  return out;
}

export function buildCookie(
  name: string,
  value: string,
  opts: { maxAge: number; secure: boolean; path?: string },
): string {
  const parts = [
    `${name}=${value}`,
    `Path=${opts.path ?? "/"}`,
    `Max-Age=${opts.maxAge}`,
    "HttpOnly",
    "SameSite=Lax",
  ];
  if (opts.secure) parts.push("Secure");
  return parts.join("; ");
}

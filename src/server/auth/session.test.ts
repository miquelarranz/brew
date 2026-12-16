import { describe, expect, it } from "vitest";
import {
  buildCookie,
  parseCookies,
  SESSION_TTL_SECONDS,
  signSession,
  verifySession,
} from "./session";

const secret = "s".repeat(32);

describe("session", () => {
  it("round-trips the username", () => {
    const value = signSession(secret, "miquel", 1000);
    expect(verifySession(secret, value, 1001)).toEqual({ status: "valid", username: "miquel" });
  });

  it("lives 30 days", () => {
    expect(SESSION_TTL_SECONDS).toBe(30 * 24 * 60 * 60);
  });

  it("rejects an expired cookie", () => {
    const value = signSession(secret, "miquel", 1000, 10);
    expect(verifySession(secret, value, 1010).status).toBe("expired");
  });

  it("rejects a tampered payload", () => {
    const value = signSession(secret, "miquel", 1000);
    const [, sig] = value.split(".");
    const forged = Buffer.from(JSON.stringify({ username: "root", exp: 9e9 })).toString(
      "base64url",
    );
    expect(verifySession(secret, `${forged}.${sig}`, 1001).status).toBe("invalid");
  });

  it("rejects a cookie signed with another secret", () => {
    const value = signSession("o".repeat(32), "miquel", 1000);
    expect(verifySession(secret, value, 1001).status).toBe("invalid");
  });

  it("rejects missing and unsigned values", () => {
    expect(verifySession(secret, undefined, 1).status).toBe("missing");
    expect(verifySession(secret, "abc", 1).status).toBe("invalid");
    expect(verifySession(secret, "a.b.c", 1).status).toBe("invalid");
  });

  it("builds an HttpOnly SameSite=Lax cookie, Secure on demand", () => {
    const c = buildCookie("s", "v", { maxAge: 5, secure: true });
    expect(c).toContain("HttpOnly");
    expect(c).toContain("SameSite=Lax");
    expect(c).toContain("Secure");
    expect(buildCookie("s", "v", { maxAge: 5, secure: false })).not.toContain("Secure");
  });

  it("parses cookies", () => {
    expect(parseCookies("a=1; b=2")).toEqual({ a: "1", b: "2" });
    expect(parseCookies(null)).toEqual({});
  });
});

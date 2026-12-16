import { describe, expect, it } from "vitest";
import { checkRequest, createAdminGuard } from "./admin-guard";
import { SESSION_COOKIE, signSession } from "./session";

const secret = "s".repeat(32);
const baseUrl = "https://brew.example";
const now = () => 2_000_000_000_000;
const nowS = Math.floor(now() / 1000);
const guard = createAdminGuard({ sessionSecret: secret, adminUsername: "miquel" }, now);
const check = (req: Request) => checkRequest(req, { baseUrl, guard });
const withCookie = (path: string, value: string, init: RequestInit = {}) =>
  new Request(`${baseUrl}${path}`, {
    ...init,
    headers: { cookie: `${SESSION_COOKIE}=${value}`, ...(init.headers as object) },
  });

describe("checkRequest", () => {
  it("redirects an admin page without a cookie to the login page", () => {
    const res = check(new Request(`${baseUrl}/admin`));
    expect(res?.status).toBe(303);
    expect(res?.headers.get("location")).toBe("/admin/login");
  });

  it("answers 401 for /admin/api without a cookie", () => {
    expect(check(new Request(`${baseUrl}/admin/api/bags`))?.status).toBe(401);
  });

  it("lets a valid session through", () => {
    expect(check(withCookie("/admin", signSession(secret, "miquel", nowS)))).toBeNull();
  });

  it("rejects tampered, expired, other-user and unsigned cookies", () => {
    const good = signSession(secret, "miquel", nowS);
    const expired = signSession(secret, "miquel", nowS - 100, 10);
    const other = signSession(secret, "someone", nowS);
    for (const value of [`${good}x`, expired, other, "plain"]) {
      expect(check(withCookie("/admin", value))?.status).toBe(303);
      expect(check(withCookie("/admin/api/x", value))?.status).toBe(401);
    }
  });

  it("leaves the login page and public pages open", () => {
    expect(check(new Request(`${baseUrl}/admin/login`))).toBeNull();
    expect(check(new Request(`${baseUrl}/`))).toBeNull();
  });

  it("denies an unlisted admin path by default", () => {
    expect(check(new Request(`${baseUrl}/admin/new-thing`))?.status).toBe(303);
  });

  it("answers 403 to a state-changing request with a foreign or missing Origin", () => {
    const post = (headers: Record<string, string>) =>
      new Request(`${baseUrl}/admin/login`, { method: "POST", headers });
    expect(check(post({ origin: "https://evil.example" }))?.status).toBe(403);
    expect(check(post({}))?.status).toBe(403);
    expect(check(post({ origin: baseUrl }))).toBeNull();
  });
});

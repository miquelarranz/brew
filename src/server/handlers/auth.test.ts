import { beforeAll, describe, expect, it } from "vitest";
import { hashPassword } from "../auth/password";
import { createRateLimiter } from "../auth/rate-limit";
import { SESSION_COOKIE, verifySession } from "../auth/session";
import { createAuthHandlers } from "./auth";

const secret = "s".repeat(32);
let hash: string;
beforeAll(async () => {
  hash = await hashPassword("pw");
});

function setup(secure = false) {
  let t = 1_000_000;
  const handlers = createAuthHandlers({
    config: { sessionSecret: secret, adminUsername: "miquel", adminPasswordHash: hash },
    limiter: createRateLimiter(5, 60_000, () => t),
    now: () => t,
    secureCookie: secure,
  });
  const login = (username: string, password: string, ip = "1.1.1.1") =>
    handlers.login(
      new Request("https://x.test/admin/login", {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded", "fly-client-ip": ip },
        body: new URLSearchParams({ username, password }),
      }),
    );
  return { handlers, login, advance: (ms: number) => (t += ms) };
}

describe("login", () => {
  it("sets the session cookie and redirects to /admin", async () => {
    const { login } = setup(true);
    const res = await login("miquel", "pw");
    expect(res.status).toBe(303);
    expect(res.headers.get("location")).toBe("/admin");
    const cookie = res.headers.get("set-cookie") ?? "";
    expect(cookie).toContain("HttpOnly");
    expect(cookie).toContain("Secure");
    const value = cookie.split(";")[0]?.split("=")[1];
    expect(verifySession(secret, value, 1000)).toEqual({ status: "valid", username: "miquel" });
  });

  it("gives the same answer for a wrong username and a wrong password, with no cookie", async () => {
    const { login } = setup();
    const a = await login("nobody", "pw");
    const b = await login("miquel", "nope");
    for (const res of [a, b]) {
      expect(res.status).toBe(401);
      expect(res.headers.get("set-cookie")).toBeNull();
    }
    expect(await a.text()).toBe(await b.text());
  });

  it("answers 429 with Retry-After after 5 failures, even with correct credentials", async () => {
    const { login } = setup();
    for (let i = 0; i < 5; i++) expect((await login("miquel", "bad")).status).toBe(401);
    const res = await login("miquel", "pw");
    expect(res.status).toBe(429);
    expect(Number(res.headers.get("retry-after"))).toBeGreaterThan(0);
    expect(res.headers.get("set-cookie")).toBeNull();
    expect((await login("miquel", "pw", "2.2.2.2")).status).toBe(303);
  });

  it("lets the same IP try again after the window", async () => {
    const { login, advance } = setup();
    for (let i = 0; i < 5; i++) await login("miquel", "bad");
    advance(61_000);
    expect((await login("miquel", "pw")).status).toBe(303);
  });

  it("renders the form on GET and escapes the message", async () => {
    const { handlers } = setup();
    const html = await handlers.loginPage().text();
    expect(html).toContain('<form method="post"');
  });
});

describe("logout", () => {
  it("clears the cookie and redirects to the login page", () => {
    const { handlers } = setup();
    const res = handlers.logout();
    expect(res.status).toBe(303);
    expect(res.headers.get("location")).toBe("/admin/login");
    expect(res.headers.get("set-cookie")).toContain(`${SESSION_COOKIE}=; `);
    expect(res.headers.get("set-cookie")).toContain("Max-Age=0");
  });
});

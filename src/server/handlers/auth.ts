import { LOGIN_PATH } from "../auth/admin-routes";
import { verifyPassword } from "../auth/password";
import { clientKey, type RateLimiter } from "../auth/rate-limit";
import { buildCookie, SESSION_COOKIE, SESSION_TTL_SECONDS, signSession } from "../auth/session";
import type { Config } from "../config";

export const LOGIN_FAILED_MESSAGE = "Wrong username or password.";

const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

function page(message: string | null, status = 200, headers: HeadersInit = {}): Response {
  const note = message ? `<p role="alert">${escapeHtml(message)}</p>` : "";
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Sign in</title></head><body><main><h1>Sign in</h1>${note}<form method="post" action="${LOGIN_PATH}"><label>Username <input name="username" autocomplete="username" required></label><label>Password <input name="password" type="password" autocomplete="current-password" required></label><button type="submit">Sign in</button></form></main></body></html>`;
  return new Response(html, {
    status,
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "no-store",
      ...headers,
    },
  });
}

export type AuthDeps = {
  config: Pick<Config, "sessionSecret" | "adminUsername" | "adminPasswordHash">;
  limiter: RateLimiter;
  now: () => number;
  secureCookie: boolean;
};

/** HTTP only: login, login page and logout for the single admin user. */
export function createAuthHandlers(deps: AuthDeps) {
  const { config, limiter } = deps;

  return {
    loginPage: () => page(null),

    async login(request: Request): Promise<Response> {
      const key = clientKey(request);
      const blocked = limiter.check(key);
      if (!blocked.ok) {
        return new Response("Too many attempts. Try again later.", {
          status: 429,
          headers: { "retry-after": String(blocked.retryAfterSeconds) },
        });
      }
      const form = await request.formData().catch(() => null);
      const username = String(form?.get("username") ?? "");
      const password = String(form?.get("password") ?? "");
      // Always verify the password so a wrong username costs the same as a wrong password.
      const passwordOk = await verifyPassword(password, config.adminPasswordHash);
      if (!passwordOk || username !== config.adminUsername) {
        limiter.hit(key);
        return page(LOGIN_FAILED_MESSAGE, 401);
      }
      const value = signSession(config.sessionSecret, username, Math.floor(deps.now() / 1000));
      return new Response(null, {
        status: 303,
        headers: {
          location: "/admin",
          "set-cookie": buildCookie(SESSION_COOKIE, value, {
            maxAge: SESSION_TTL_SECONDS,
            secure: deps.secureCookie,
          }),
        },
      });
    },

    logout(): Response {
      return new Response(null, {
        status: 303,
        headers: {
          location: LOGIN_PATH,
          "set-cookie": buildCookie(SESSION_COOKIE, "", { maxAge: 0, secure: deps.secureCookie }),
        },
      });
    },
  };
}

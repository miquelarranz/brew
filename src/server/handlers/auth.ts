import { LOGIN_PATH } from "../auth/admin-routes";
import { verifyPassword } from "../auth/password";
import { clientKey, type RateLimiter } from "../auth/rate-limit";
import { buildCookie, SESSION_COOKIE, SESSION_TTL_SECONDS, signSession } from "../auth/session";
import type { Config } from "../config";

export const LOGIN_FAILED_MESSAGE = "Wrong username or password.";

export type AuthDeps = {
  config: Pick<Config, "sessionSecret" | "adminUsername" | "adminPasswordHash">;
  limiter: RateLimiter;
  now: () => number;
  secureCookie: boolean;
};

/** HTTP only: login and logout (the page is `pages/admin/login.astro`) for the single admin user. */
export function createAuthHandlers(deps: AuthDeps) {
  const { config, limiter } = deps;

  return {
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
        return new Response(LOGIN_FAILED_MESSAGE, { status: 401 });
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

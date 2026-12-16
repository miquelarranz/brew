import type { Config } from "../config";
import { accessFor, isAdminApiPath, isAdminPath, LOGIN_PATH } from "./admin-routes";
import { parseCookies, SESSION_COOKIE, verifySession } from "./session";

/** Decides whether a request carries a valid admin session. */
export type AdminGuard = (request: Request) => boolean;

export function createAdminGuard(
  config: Pick<Config, "sessionSecret" | "adminUsername">,
  now: () => number,
): AdminGuard {
  return (request) => {
    const cookie = parseCookies(request.headers.get("cookie"))[SESSION_COOKIE];
    const session = verifySession(config.sessionSecret, cookie, Math.floor(now() / 1000));
    return session.status === "valid" && session.username === config.adminUsername;
  };
}

const SAFE_METHODS = ["GET", "HEAD", "OPTIONS"];

/** A state-changing request must come from the app's own origin. */
export function hasOwnOrigin(request: Request, baseUrl: string): boolean {
  if (SAFE_METHODS.includes(request.method)) return true;
  const origin = request.headers.get("origin");
  try {
    return origin !== null && new URL(origin).origin === new URL(baseUrl).origin;
  } catch {
    return false;
  }
}

/** Returns a Response that stops the request, or null to let it through. */
export function checkRequest(
  request: Request,
  deps: { baseUrl: string; guard: AdminGuard },
): Response | null {
  if (!hasOwnOrigin(request, deps.baseUrl)) return new Response("Forbidden", { status: 403 });
  const { pathname } = new URL(request.url);
  if (!isAdminPath(pathname) || accessFor(pathname) === "public") return null;
  if (deps.guard(request)) return null;
  if (isAdminApiPath(pathname)) return new Response("Unauthorized", { status: 401 });
  return new Response(null, { status: 303, headers: { location: LOGIN_PATH } });
}

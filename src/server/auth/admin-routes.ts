/**
 * Every route under `src/pages/admin`, with who may call it. A route missing here is treated as
 * `session` (deny by default), and the auth-coverage test fails until it is listed on purpose.
 */
export type AdminAccess = "public" | "session";

export type AdminRoute = { file: string; path: string; access: AdminAccess };

export const ADMIN_ROUTES: readonly AdminRoute[] = [
  { file: "index.astro", path: "/admin", access: "session" },
  { file: "bags/index.astro", path: "/admin/bags", access: "session" },
  { file: "bags/new.astro", path: "/admin/bags/new", access: "session" },
  { file: "bags/[id].astro", path: "/admin/bags/[id]", access: "session" },
  { file: "bags/[id]/brews/new.astro", path: "/admin/bags/[id]/brews/new", access: "session" },
  { file: "brews/[id].astro", path: "/admin/brews/[id]", access: "session" },
  { file: "grinders/index.astro", path: "/admin/grinders", access: "session" },
  { file: "grinders/new.astro", path: "/admin/grinders/new", access: "session" },
  { file: "grinders/[id].astro", path: "/admin/grinders/[id]", access: "session" },
  { file: "login.astro", path: "/admin/login", access: "public" },
  { file: "logout.ts", path: "/admin/logout", access: "public" },
];

export const LOGIN_PATH = "/admin/login";

export function isAdminPath(pathname: string): boolean {
  return pathname === "/admin" || pathname.startsWith("/admin/");
}

export function isAdminApiPath(pathname: string): boolean {
  return pathname === "/admin/api" || pathname.startsWith("/admin/api/");
}

export function accessFor(pathname: string): AdminAccess {
  const clean = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  return ADMIN_ROUTES.find((r) => r.path === clean)?.access ?? "session";
}

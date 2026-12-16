import { existsSync, readdirSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";
import { checkRequest, createAdminGuard } from "./admin-guard";
import { ADMIN_ROUTES, accessFor } from "./admin-routes";

const pagesDir = join(import.meta.dirname, "../../pages/admin");

function files(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? files(join(dir, e.name)) : [join(dir, e.name)],
  );
}

describe("admin auth coverage", () => {
  const onDisk = files(pagesDir).map((f) => relative(pagesDir, f));

  it("lists every file under src/pages/admin in ADMIN_ROUTES", () => {
    const listed = ADMIN_ROUTES.map((r) => r.file);
    expect(onDisk.filter((f) => !listed.includes(f))).toEqual([]);
  });

  it("lists no route whose file is gone", () => {
    expect(
      ADMIN_ROUTES.filter((r) => !existsSync(join(pagesDir, r.file))).map((r) => r.file),
    ).toEqual([]);
  });

  it("blocks every session route without a cookie and every one stays below /admin", () => {
    const guard = createAdminGuard({ sessionSecret: "s".repeat(32), adminUsername: "u" }, Date.now);
    for (const route of ADMIN_ROUTES) {
      expect(route.path.startsWith("/admin")).toBe(true);
      expect(accessFor(route.path)).toBe(route.access);
      if (route.access === "session") {
        const res = checkRequest(new Request(`https://x.test${route.path}`), {
          baseUrl: "https://x.test",
          guard,
        });
        expect(res?.status, route.path).toBe(303);
      }
    }
  });
});

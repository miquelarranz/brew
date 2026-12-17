import { expect, test } from "@playwright/test";

test("home page and health check respond", async ({ page, request }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Brew" })).toBeVisible();
  expect((await request.get("/health")).status()).toBe(200);
});

test("manifest is installable: start_url /admin, standalone, icons served", async ({ request }) => {
  const res = await request.get("/manifest.webmanifest");
  expect(res.status()).toBe(200);
  const m = await res.json();
  expect(m.start_url).toBe("/admin");
  expect(m.display).toBe("standalone");
  for (const icon of m.icons) expect((await request.get(icon.src)).status()).toBe(200);
});

test("service worker and offline page are public", async ({ request }) => {
  expect((await request.get("/sw.js")).status()).toBe(200);
  const offline = await request.get("/offline");
  expect(offline.status()).toBe(200);
  expect(await offline.text()).toContain("You are offline");
});

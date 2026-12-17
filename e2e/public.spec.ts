import { expect, test } from "@playwright/test";

test("public pages need no login and show no admin controls", async ({ page }) => {
  for (const path of ["/", "/coffees"]) {
    const res = await page.goto(path);
    expect(res?.status()).toBe(200);
    await expect(page.locator('a[href^="/admin"], form')).toHaveCount(0);
  }
});

test("an unknown coffee is a styled 404", async ({ page }) => {
  const res = await page.goto("/coffees/00000000-0000-4000-8000-0000000000ff");
  expect(res?.status()).toBe(404);
  await expect(page.getByRole("heading", { name: "Not found" })).toBeVisible();
  const bad = await page.goto("/coffees/not-an-id");
  expect(bad?.status()).toBe(404);
});

test("robots.txt disallows /admin and the sitemap leaves it out", async ({ request }) => {
  expect(await (await request.get("/robots.txt")).text()).toContain("Disallow: /admin");
  const sitemap = await request.get("/sitemap.xml");
  expect(sitemap.status()).toBe(200);
  expect(await sitemap.text()).not.toContain("/admin");
});

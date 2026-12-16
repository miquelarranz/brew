import { expect, test } from "@playwright/test";

test("home page and health check respond", async ({ page, request }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Brew" })).toBeVisible();
  expect((await request.get("/health")).status()).toBe(200);
});

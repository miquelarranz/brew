import { expect, test } from "@playwright/test";

const widths = [390, 1280];
// Public pages and the login page. Signed-in admin pages are checked by hand (docs/ui-verification.md).
const pages = ["/", "/coffees", "/offline", "/admin/login"];

for (const path of pages) {
  for (const width of widths) {
    test(`${path} has no horizontal scroll at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto(path);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);
    });
  }

  test(`${path}: every focusable element shows a focus state`, async ({ page }) => {
    await page.goto(path);
    const count = await page.locator("a[href], button, input, select, textarea, [tabindex='0']").count();
    for (let i = 0; i < count; i++) {
      await page.keyboard.press("Tab");
      const outline = await page.evaluate(() => {
        const el = document.activeElement;
        if (!el || el === document.body) return "none";
        const s = getComputedStyle(el);
        return s.outlineStyle !== "none" && Number.parseFloat(s.outlineWidth) > 0
          ? "outline"
          : s.boxShadow !== "none"
            ? "shadow"
            : "none";
      });
      expect(outline).not.toBe("none");
    }
  });
}

test("styleguide is not served in production", async ({ request }) => {
  expect((await request.get("/styleguide")).status()).toBe(404);
});

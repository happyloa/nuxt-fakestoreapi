import { test, expect } from "@playwright/test";

// Runs in WebKit, where a tall photo can stretch its frame and widen the page.
const tallPhoto =
  '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="1000"><rect width="400" height="1000"/></svg>';

test("photos keep their frames and no page scrolls sideways on phones", async ({ page }) => {
  await page.route("https://fakestoreapi.com/**", (route) =>
    route.fulfill({ contentType: "image/svg+xml", body: tallPhoto }),
  );
  await page.addInitScript((image) => {
    const item = { id: 2, title: "Curved Monitor (LC49HG90DMNXZA)", price: 999.99, image };
    localStorage.setItem("storefront-cart-v1", JSON.stringify([{ ...item, quantity: 99 }]));
  }, "https://fakestoreapi.com/img/tall.jpg");

  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: 844 });
    for (const path of ["/", "/en", "/product/2", "/cart", "/login", "/api"]) {
      await page.goto(path);
      await expect(page.locator("header button[aria-pressed]").first()).toBeAttached();
      await page.waitForLoadState("networkidle");
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      expect(overflow, `${path} at ${width}px`).toBeLessThanOrEqual(0);
      const frame =
        path === "/product/2"
          ? page.locator("main figure")
          : page.locator("main li span:has(> img)");
      if (path === "/product/2" || path === "/cart") {
        const box = await frame.first().boundingBox();
        expect(Math.abs(box.width - box.height), `frame on ${path} at ${width}px`).toBeLessThan(1);
      }
    }
  }
});

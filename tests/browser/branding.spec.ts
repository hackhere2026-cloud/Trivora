import { test, expect } from "@playwright/test";
import { REGISTRATION_URL } from "../../lib/registration";
test("all registration CTAs use the organizer’s Unstop destination", async ({
  page,
  request,
}) => {
  await page.goto("/");
  for (const link of await page
    .getByRole("link", { name: /^Register$|Be part of TRIVORA/ })
    .all())
    await expect(link).toHaveAttribute("href", REGISTRATION_URL);
  const response = await request.get("/register", { maxRedirects: 0 });
  expect(response.status()).toBe(307);
  expect(response.headers().location).toBe(REGISTRATION_URL);
  await expect(page.locator(".hero h1 .trivora-wordmark")).toBeVisible();
  expect(
    await page
      .locator("body")
      .evaluate((e) => getComputedStyle(e).backgroundColor),
  ).toBe("rgb(8, 7, 13)");
  expect(
    await page
      .locator(".hero .primary")
      .evaluate((e) => getComputedStyle(e).backgroundColor),
  ).toBe("rgb(124, 58, 237)");
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.screenshot({ path: "/private/tmp/trivora-brand-desktop.png" });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: "/private/tmp/trivora-brand-mobile.png" });
});

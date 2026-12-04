import { test, expect } from "@playwright/test";
test("homepage identity and real navigation", async ({ page }) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: /TRIVORA/ }).first(),
  ).toBeVisible();
  await page.getByRole("link", { name: "Explore TRIVORA" }).click();
  await expect(page).toHaveURL(/#about/);
  await page.goto("/challenges");
  await page.getByRole("button", { name: "AI × Cloud", exact: true }).click();
  await expect(page.locator(".challenge-card")).toHaveCount(1);
  await page.locator(".challenge-card").first().click();
  await expect(
    page.getByText("Cloud Requirements", { exact: true }),
  ).toBeVisible();
});
test("FAQ supports expansion and mobile navigation", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByRole("button", { name: "Open navigation" }).click();
  await page
    .getByRole("navigation", { name: "Main navigation" })
    .getByRole("link", { name: "FAQ", exact: true })
    .click();
  await page.getByRole("button", { name: /What is the team size/ }).click();
  await expect(
    page.getByText("Participate solo or form a team of up to four members."),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBeTruthy();
});
test("private APIs and invalid routes stay protected", async ({
  request,
  page,
}) => {
  const r = await request.get("/api/admin/participants");
  expect([401, 503]).toContain(r.status());
  await page.goto("/definitely-not-a-page");
  await expect(
    page.getByRole("heading", { name: "Beyond the map." }),
  ).toBeVisible();
});

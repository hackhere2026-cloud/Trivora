import { test, expect } from "@playwright/test";
test("production administrator can sign in and read the connected database", async ({
  page,
  request,
}) => {
  test.skip(
    process.env.RUN_PRODUCTION_SMOKE !== "1",
    "Explicit production smoke check only. Does not create event records.",
  );
  const origin = process.env.TEST_BASE_URL!;
  const response = await request.post("/api/auth/login", {
    headers: { Origin: origin },
    data: {
      email: process.env.ADMIN_EMAIL,
      password: process.env.ADMIN_PASSWORD,
    },
  });
  expect(response.status()).toBe(200);
  try {
    const state = await request.storageState();
    expect(
      state.cookies.some(
        (c) => c.name === "trivora_session" && c.secure && c.httpOnly,
      ),
    ).toBeTruthy();
    await page.context().addCookies(state.cookies);
    await page.goto("/admin");
    await expect(
      page.getByRole("heading", { name: "Registrations · last 30 days" }),
    ).toBeVisible({ timeout: 30000 });
    const dashboard = await request.get("/api/dashboard");
    expect(dashboard.status()).toBe(200);
    expect((await dashboard.json()).user.role).toBe("ADMIN");
    const showcase = await request.get("/api/showcase");
    expect(showcase.status()).toBe(200);
    const challenges = await request.get("/api/admin/challenges");
    expect(challenges.status()).toBe(200);
    expect((await challenges.json()).total).toBe(13);
    expect((await request.get("/api/jobs")).status()).toBe(401);
  } finally {
    await request.post("/api/auth/logout", {
      headers: { Origin: origin },
      data: {},
    });
  }
});

import { test, expect } from "@playwright/test";

test.describe("route smoke", () => {
  test("public and shared routes render", async ({ page }) => {
    for (const route of [
      "/",
      "/terms",
      "/privacy",
      "/forgot-password",
      "/maintenance",
      "/offline",
      "/not-a-real-route",
    ]) {
      const response = await page.goto(route);
      expect(response?.status()).toBeLessThan(500);
      await expect(page.locator("body")).toBeVisible();
    }
  });

  test("removed registration, status, approval, and mobile-gate routes return 404", async ({
    page,
  }) => {
    for (const route of [
      "/s/removed/register",
      "/s/removed/registration-received",
      "/s/removed/status",
      "/s/removed/mobile-required",
      "/host/stations/removed/voters",
      "/host/stations/removed/approval-queue",
    ]) {
      const response = await page.goto(route);
      expect(response?.status(), route).toBe(404);
    }
  });
});

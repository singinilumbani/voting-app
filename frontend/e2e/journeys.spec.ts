import { expect, test } from "@playwright/test";
import {
  createAndLaunchOpenStation,
  findStationByName,
  requireBackend,
  signupHost,
  uniqueSuffix,
  uniqueUsername,
} from "./helpers";

test.describe("voting journeys", () => {
  test.beforeAll(async ({ request }) => {
    await requireBackend(request);
  });

  test("Restricted roster-to-ballot journey waits for the BT2 test email outbox", async () => {
    test.skip(
      true,
      "Skipped until BT2 provides the development-only test email outbox. The integration pack covers the Restricted API journey.",
    );
  });

  test("host creates an Open station, submits a ballot, and sees analytics", async ({
    page,
    context,
  }, testInfo) => {
    test.skip(
      testInfo.project.name === "desktop",
      "Covered once in the mobile project.",
    );
    await signupHost(page, uniqueUsername("open"));
    const stationName = `Open E2E ${uniqueSuffix()}`;
    const launched = await createAndLaunchOpenStation(page, {
      name: stationName,
    });
    const station = await findStationByName(context, stationName);
    expect(station.id).not.toBe("");

    await page.goto(`/s/${launched.publicId}/ballot`);
    await page.getByRole("button", { name: /Candidate One/ }).click();
    await page.getByRole("button", { name: "Submit Ballot" }).click();
    await page.getByRole("button", { name: "Confirm and submit" }).click();
    await expect(page.getByText("Vote submitted")).toBeVisible();

    await page.goto(`/host/stations/${station.id}/analytics`);
    await expect(
      page.getByRole("heading", { name: "Live analytics" }),
    ).toBeVisible();
    await expect(page.getByText("1", { exact: true })).toBeVisible();

    await page.goto(`/s/${launched.publicId}/ballot`);
    await page.getByRole("button", { name: /Candidate One/ }).click();
    await page.getByRole("button", { name: "Submit Ballot" }).click();
    await page.getByRole("button", { name: "Confirm and submit" }).click();
    await expect(
      page.getByRole("alert").getByText(/already submitted|already voted/i),
    ).toBeVisible();
  });
});

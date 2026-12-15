import { afterEach, describe, expect, it, vi } from "vitest";
import { publicStationUrl } from "./public-station-url";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("publicStationUrl", () => {
  it("builds a station share link from NEXT_PUBLIC_APP_URL", () => {
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://app.example.test");
    expect(publicStationUrl("public-id")).toBe(
      "https://app.example.test/s/public-id",
    );
  });
});

import { afterEach, describe, expect, it, vi } from "vitest";
import { publicStationConfigApi } from "./public-station-config";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("public station server config", () => {
  it("returns a mock station only outside production", async () => {
    vi.stubEnv("NEXT_PUBLIC_ENV", "staging");
    vi.stubEnv("MOCK_PUBLIC_CONFIG", "1");

    await expect(
      publicStationConfigApi.getServer("lighthouse"),
    ).resolves.toMatchObject({
      station: {
        publicId: "lighthouse",
        mode: "PUBLIC_POLL",
        status: "OPEN",
      },
    });
  });

  it("uses the Lighthouse station in explicit browser mock mode", async () => {
    vi.stubEnv("NEXT_PUBLIC_ENV", "development");
    vi.stubEnv("NEXT_PUBLIC_API_MODE", "mock");
    vi.stubEnv("NEXT_PUBLIC_ENABLE_MOCKS", "true");

    await expect(
      publicStationConfigApi.getServer("lighthouse"),
    ).resolves.toMatchObject({
      station: {
        publicId: "lighthouse",
        mode: "PUBLIC_POLL",
        status: "OPEN",
      },
    });
  });

  it("refuses public config mocks in production", async () => {
    vi.stubEnv("NEXT_PUBLIC_ENV", "production");
    vi.stubEnv("MOCK_PUBLIC_CONFIG", "1");

    await expect(
      publicStationConfigApi.getServer("lighthouse"),
    ).rejects.toThrow();
  });
});

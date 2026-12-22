import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/client";
import {
  getPublicStationConfigOrNotFound,
} from "./layout";

const { getServerMock, notFoundMock } = vi.hoisted(() => ({
  getServerMock: vi.fn(),
  notFoundMock: vi.fn(() => {
    throw new Error("NOT_FOUND");
  }),
}));

vi.mock("next/navigation", () => ({ notFound: notFoundMock }));
vi.mock("next/server", () => ({
  connection: vi.fn(async () => undefined),
}));
vi.mock("@/lib/api/public-station-config", () => ({
  publicStationConfigApi: { getServer: getServerMock },
}));

afterEach(() => {
  getServerMock.mockReset();
  notFoundMock.mockClear();
});

describe("public station lookup", () => {
  it("calls notFound for a station API 404", async () => {
    getServerMock.mockRejectedValue(
      new ApiError({ key: "errors.station.not_found", status: 404 }),
    );

    await expect(
      getPublicStationConfigOrNotFound("missing-station"),
    ).rejects.toThrow("NOT_FOUND");
    expect(notFoundMock).toHaveBeenCalledOnce();
  });

  it("propagates non-404 failures instead of rendering not found", async () => {
    const failure = new ApiError({
      key: "errors.internal",
      status: 503,
    });
    getServerMock.mockRejectedValue(failure);

    await expect(
      getPublicStationConfigOrNotFound("station-id"),
    ).rejects.toBe(failure);
    expect(notFoundMock).not.toHaveBeenCalled();
  });
});

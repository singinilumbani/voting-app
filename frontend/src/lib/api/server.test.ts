import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { serverApiFetch } from "./server";

vi.mock("next/headers", () => ({
  headers: vi.fn(async () =>
    new Headers({ cookie: "host_session=session-value" }),
  ),
}));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  delete process.env.API_PROXY_SECRET;
});

describe("server API fetch", () => {
  it("adds the proxy secret and incoming cookie to server requests", async () => {
    vi.stubEnv("NEXT_PUBLIC_API_MODE", "proxy");
    vi.stubEnv("API_PROXY_TARGET", "https://api.example.test");
    vi.stubEnv("API_PROXY_SECRET", "test-secret");
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      serverApiFetch("/api/v1/test", z.object({ ok: z.boolean() })),
    ).resolves.toEqual({ ok: true });

    const requestHeaders = fetchMock.mock.calls[0]?.[1]?.headers as Headers;
    expect(requestHeaders.get("x-proxy-secret")).toBe("test-secret");
    expect(requestHeaders.get("cookie")).toBe("host_session=session-value");
  });
});

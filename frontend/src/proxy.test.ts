import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

async function loadProxy() {
  return import("./proxy");
}

beforeEach(() => {
  vi.resetModules();
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  delete process.env.API_PROXY_SECRET;
});

describe("host proxy", () => {
  it("redirects host routes to the landing page without a session cookie", () => {
    vi.stubEnv("NEXT_PUBLIC_API_MODE", "proxy");
    vi.stubEnv("API_PROXY_SECRET", "test-secret");
    const request = new NextRequest("https://app.example.test/host/stations");
    const response = loadProxy().then(({ proxy }) => proxy(request));
    return response.then((result) => {
      expect(result.status).toBe(307);
      expect(result.headers.get("location")).toBe(
        "https://app.example.test/",
      );
    });
  });

  it("allows a host route when the session cookie exists", () => {
    const request = new NextRequest("https://app.example.test/host/stations", {
      headers: { cookie: "host_session=session-value" },
    });
    vi.stubEnv("NEXT_PUBLIC_API_MODE", "proxy");
    vi.stubEnv("API_PROXY_SECRET", "test-secret");
    return loadProxy().then(({ proxy }) => {
      const response = proxy(request);
      expect(response.headers.get("x-middleware-next")).toBe("1");
    });
  });

  it("matches API and host routes", async () => {
    vi.stubEnv("NEXT_PUBLIC_API_MODE", "proxy");
    vi.stubEnv("API_PROXY_SECRET", "test-secret");
    const { config } = await loadProxy();
    expect(config.matcher).toEqual(["/api/v1/:path*", "/host/:path*"]);
  });

  it("omits the secret and warns once when API_PROXY_SECRET is missing", async () => {
    vi.stubEnv("NEXT_PUBLIC_API_MODE", "proxy");
    delete process.env.API_PROXY_SECRET;
    const warning = vi
      .spyOn(console, "warn")
      .mockImplementation(() => undefined);

    const { proxy } = await loadProxy();
    const first = proxy(new NextRequest("https://app.example.test/api/v1/health"));
    const second = proxy(new NextRequest("https://app.example.test/api/v1/health"));

    expect(
      first.headers.get("x-middleware-request-x-proxy-secret"),
    ).toBeNull();
    expect(
      second.headers.get("x-middleware-request-x-proxy-secret"),
    ).toBeNull();
    expect(warning).toHaveBeenCalledOnce();
  });

  it("adds the server-only secret to API requests", async () => {
    vi.stubEnv("NEXT_PUBLIC_API_MODE", "proxy");
    vi.stubEnv("API_PROXY_SECRET", "test-secret");
    const { proxy } = await loadProxy();
    const response = proxy(new NextRequest("https://app.example.test/api/v1/health"));

    expect(
      response.headers.get("x-middleware-request-x-proxy-secret"),
    ).toBe("test-secret");
    expect(response.headers.get("x-proxy-secret")).toBeNull();
  });

  it("does not add the secret to host routes", async () => {
    vi.stubEnv("NEXT_PUBLIC_API_MODE", "proxy");
    vi.stubEnv("API_PROXY_SECRET", "test-secret");
    const request = new NextRequest("https://app.example.test/host/stations", {
      headers: { cookie: "host_session=session-value" },
    });
    const { proxy } = await loadProxy();
    const response = proxy(request);

    expect(
      response.headers.get("x-middleware-request-x-proxy-secret"),
    ).toBeNull();
  });
});

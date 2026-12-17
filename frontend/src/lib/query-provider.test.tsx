import { useQueryClient } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import { useEffect } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { sessionQueryKey } from "@/lib/session";
import { AppProviders } from "./query-provider";

const { push, startMockWorker } = vi.hoisted(() => ({
  push: vi.fn(),
  startMockWorker: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push }),
}));
vi.mock("./mock-worker", () => ({ startMockWorker }));

function TriggerSessionExpiredEvent() {
  const queryClient = useQueryClient();

  useEffect(() => {
    queryClient.setQueryData(sessionQueryKey, { host: {} });
    const timer = window.setTimeout(() => {
      window.dispatchEvent(new Event("vote:session-expired"));
    }, 0);

    return () => window.clearTimeout(timer);
  }, [queryClient]);

  return null;
}

describe("application query provider", () => {
  beforeEach(() => {
    push.mockReset();
    startMockWorker.mockReset();
    vi.stubEnv("NEXT_PUBLIC_ENV", "development");
    vi.stubEnv("NEXT_PUBLIC_API_MODE", "proxy");
    vi.stubEnv("NEXT_PUBLIC_ENABLE_MOCKS", "false");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("renders the session-expired dialog inside its query client", async () => {
    render(
      <AppProviders>
        <TriggerSessionExpiredEvent />
      </AppProviders>,
    );

    expect(await screen.findByRole("dialog")).toBeInTheDocument();
  });

  it("does not start MSW when mocks are disabled", async () => {
    render(<AppProviders><div /></AppProviders>);

    await waitFor(() => {
      expect(startMockWorker).not.toHaveBeenCalled();
    });
  });

  it("does not start MSW in proxy mode, even if the enable flag is set", async () => {
    vi.stubEnv("NEXT_PUBLIC_ENABLE_MOCKS", "true");
    render(<AppProviders><div /></AppProviders>);

    await waitFor(() => {
      expect(startMockWorker).not.toHaveBeenCalled();
    });
  });

  it("starts MSW only in explicit mock mode", async () => {
    vi.stubEnv("NEXT_PUBLIC_API_MODE", "mock");
    vi.stubEnv("NEXT_PUBLIC_ENABLE_MOCKS", "true");
    render(<AppProviders><div /></AppProviders>);

    await waitFor(() => {
      expect(startMockWorker).toHaveBeenCalledOnce();
    });
  });
});

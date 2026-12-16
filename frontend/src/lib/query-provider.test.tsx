import { useQueryClient } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { useEffect } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { sessionQueryKey } from "@/lib/session";
import { AppProviders } from "./query-provider";

const { push } = vi.hoisted(() => ({ push: vi.fn() }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push }),
}));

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
  });

  it("renders the session-expired dialog inside its query client", async () => {
    render(
      <AppProviders>
        <TriggerSessionExpiredEvent />
      </AppProviders>,
    );

    expect(await screen.findByRole("dialog")).toBeInTheDocument();
  });
});

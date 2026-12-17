import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { AnalyticsSnapshot, HostDto, StationDto } from "@/lib/api/schemas";
import { analyticsApi } from "@/lib/api/analytics";
import { stationsApi } from "@/lib/api/stations";
import { StationDashboard } from "./StationDashboard";

const { pushMock } = vi.hoisted(() => ({ pushMock: vi.fn() }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: pushMock, replace: vi.fn() }),
}));

const sampleStation: StationDto = {
  id: "station-1",
  stationId: "station-1",
  publicId: "public-1",
  name: "Community election",
  mode: "CLOSED_VOTE",
  status: "OPEN",
  voteStartsAt: null,
  voteEndsAt: null,
  ballotsCast: 0,
};

const draftStation: StationDto = {
  ...sampleStation,
  id: "station-2",
  stationId: "station-2",
  publicId: "public-2",
  name: "Open community poll",
  mode: "PUBLIC_POLL",
  status: "DRAFT",
};

const sampleSnapshot: AnalyticsSnapshot = {
  stationId: "station-1",
  stationName: "Community election",
  stationMode: "CLOSED_VOTE",
  status: "OPEN",
  state: "LIVE",
  ballotsCast: 8,
  rosterSize: 12,
  invitationCounts: { sent: 9, queued: 1, failed: 1, notSent: 1 },
  possibleDuplicates: 0,
  timeRemainingSeconds: 300,
  categories: [],
  abstentions: 0,
  lastUpdated: new Date().toISOString(),
};

const longTermHost: HostDto = {
  id: "host-1",
  username: "host",
  email: "host@example.test",
  accountType: "LONG_TERM",
  plan: "FREE",
  createdAt: "2026-01-01T00:00:00.000Z",
  purgeAt: null,
  lastLoginAt: null,
};

function renderDashboard(host: HostDto = longTermHost) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <StationDashboard host={host} />
    </QueryClientProvider>,
  );
}

afterEach(() => {
  vi.restoreAllMocks();
  window.localStorage.clear();
});

describe("station dashboard", () => {
  it("styles the empty-state voting icon as a large low-opacity outlined symbol", async () => {
    vi.spyOn(stationsApi, "list").mockResolvedValue({ stations: [] });
    renderDashboard();

    expect(await screen.findByRole("heading", { name: "No voting sessions yet" }))
      .toBeInTheDocument();
    expect(screen.getByText("how_to_vote")).toHaveClass("material-symbols-outlined");
    expect(screen.getByText("how_to_vote").parentElement).toHaveClass(
      "host-empty-state",
    );

    const stylesheet = await readFile(
      resolve(process.cwd(), "src/styles/globals.css"),
      "utf8",
    );
    const iconRule = stylesheet.match(
      /\.station-dashboard \.ui-empty-state \.material-symbols-outlined\s*\{([^}]+)\}/,
    )?.[1];
    expect(iconRule).toContain("color: var(--color-alabaster)");
    expect(iconRule).toContain("font-size: 4.5rem");
    expect(iconRule).toContain("opacity: 0.6");
  });

  it("filters by v4 station status and sends search text to the stations API", async () => {
    const list = vi
      .spyOn(stationsApi, "list")
      .mockResolvedValue({ stations: [sampleStation, draftStation] });
    vi.spyOn(analyticsApi, "snapshot").mockResolvedValue(sampleSnapshot);
    renderDashboard();

    expect(await screen.findByText("Community election")).toBeInTheDocument();
    const filters = screen.getByRole("group", {
      name: "Filter polling stations",
    });
    fireEvent.click(within(filters).getByRole("button", { name: "DRAFT" }));
    expect(await screen.findByText("Open community poll")).toBeInTheDocument();
    expect(screen.queryByText("Community election")).not.toBeInTheDocument();
    await waitFor(() =>
      expect(list).toHaveBeenLastCalledWith({
        filter: "All",
        search: "",
      }),
    );

    const searchField = await screen.findByRole("textbox", {
      name: "Search polling stations",
    });
    fireEvent.change(searchField, { target: { value: "community" } });
    await waitFor(() =>
      expect(list).toHaveBeenLastCalledWith({
        filter: "All",
        search: "community",
      }),
    );
    expect(await screen.findByText("0 ballots cast")).toBeInTheDocument();
  });

  it("shows roster, invitations sent, and ballots for Restricted cards only", async () => {
    vi.spyOn(stationsApi, "list").mockResolvedValue({
      stations: [
        sampleStation,
        {
          ...draftStation,
          status: "OPEN",
          ballotsCast: 17,
        },
      ],
    });
    vi.spyOn(analyticsApi, "snapshot").mockResolvedValue(sampleSnapshot);
    renderDashboard();

    expect(await screen.findByText("12 roster members")).toBeVisible();
    expect(screen.getByText("9 invitations sent")).toBeVisible();
    expect(screen.getByText("8 ballots cast")).toBeVisible();
    expect(screen.getByText("17 ballots cast")).toBeVisible();
    const openCard = screen.getByRole("button", {
      name: "Open polling station Open community poll",
    });
    expect(
      within(openCard).queryByText(/roster members|invitations sent/),
    ).not.toBeInTheDocument();
  });

  it("shows account purge, inactivity, and payment warnings", async () => {
    vi.spyOn(stationsApi, "list").mockResolvedValue({
      stations: [sampleStation],
    });
    vi.spyOn(analyticsApi, "snapshot").mockResolvedValue(sampleSnapshot);
    const temporaryHost = {
      ...longTermHost,
      accountType: "TEMPORARY" as const,
      plan: "PAYMENT_REQUIRED",
      purgeAt: new Date(Date.now() + 2 * 86_400_000).toISOString(),
    };
    const { rerender } = renderDashboard(temporaryHost);

    expect(
      await screen.findByText(
        /temporary account and its data will be deleted in 2 days/i,
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "Payment is required before this polling station can open.",
      ),
    ).toBeInTheDocument();

    const inactiveHost = {
      ...longTermHost,
      lastLoginAt: new Date(Date.now() - 160 * 86_400_000).toISOString(),
    };
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    rerender(
      <QueryClientProvider client={queryClient}>
        <StationDashboard host={inactiveHost} />
      </QueryClientProvider>,
    );
    expect(await screen.findByText(/inactive for five months/i)).toBeInTheDocument();
  });
});

import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { stationsApi } from "@/lib/api/stations";
import { DispatchPanel } from "./DispatchPanel";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("DispatchPanel", () => {
  it("requires confirmation before dispatching and reports queue counts", async () => {
    const status = vi
      .spyOn(stationsApi, "invitationStatus")
      .mockResolvedValueOnce({
        counts: { total: 2, notSent: 2, queued: 0, sent: 0, failed: 0 },
        queuePending: false,
        estimatedDailyCapacity: 600,
      })
      .mockResolvedValue({
        counts: { total: 2, notSent: 0, queued: 2, sent: 0, failed: 0 },
        queuePending: true,
        estimatedDailyCapacity: 600,
      });
    const dispatch = vi.spyOn(stationsApi, "dispatchInvitations").mockResolvedValue({
      notSent: 0,
      queued: 2,
      sent: 0,
      failed: 0,
      queuePending: false,
    });

    render(<DispatchPanel stationId="station-1" stationStatus="DRAFT" />);
    expect(await screen.findByText("About 600 emails per day available")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Dispatch Voting Invitations" }));
    expect(
      await screen.findByText("Only members with NOT_SENT or FAILED status will be queued."),
    ).toBeInTheDocument();
    const dialog = screen.getByRole("dialog", { name: "Dispatch voting invitations?" });
    fireEvent.click(
      within(dialog).getByRole("button", {
        name: "Dispatch Voting Invitations",
      }),
    );

    await waitFor(() => expect(dispatch).toHaveBeenCalledWith("station-1"));
    expect(await screen.findByText("2 queued")).toBeInTheDocument();
    expect(status).toHaveBeenCalledTimes(2);
  });

  it("shows capacity and real invitation counts for a configured key pool", async () => {
    vi.spyOn(stationsApi, "invitationStatus").mockResolvedValue({
      counts: { total: 10, notSent: 2, queued: 3, sent: 5, failed: 0 },
      queuePending: true,
      estimatedDailyCapacity: 300,
    });

    render(<DispatchPanel stationId="station-1" stationStatus="DRAFT" />);

    expect(
      await screen.findByText("About 300 emails per day available"),
    ).toBeInTheDocument();
    expect(screen.getByText("2 not sent")).toBeInTheDocument();
    expect(screen.getByText("3 queued")).toBeInTheDocument();
    expect(screen.getByText("5 sent")).toBeInTheDocument();
    expect(screen.getByText("0 failed")).toBeInTheDocument();
    expect(
      screen.queryByText("Invitation dispatch is temporarily unavailable."),
    ).not.toBeInTheDocument();
  });

  it("shows the unconfigured notice when daily capacity is zero", async () => {
    vi.spyOn(stationsApi, "invitationStatus").mockResolvedValue({
      counts: { total: 0, notSent: 0, queued: 0, sent: 0, failed: 0 },
      queuePending: false,
      estimatedDailyCapacity: 0,
    });

    render(<DispatchPanel stationId="station-1" stationStatus="DRAFT" />);

    expect(
      await screen.findByText("Invitation dispatch is temporarily unavailable."),
    ).toBeInTheDocument();
    expect(
      screen.queryByText("About 0 emails per day available"),
    ).not.toBeInTheDocument();
  });
});

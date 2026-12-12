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
        notSent: 2,
        queued: 0,
        sent: 0,
        failed: 0,
        queuePending: false,
        estimatedDailyCapacity: 600,
      })
      .mockResolvedValue({
        notSent: 0,
        queued: 2,
        sent: 0,
        failed: 0,
        queuePending: false,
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
});

import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { stationsApi } from "@/lib/api/stations";
import { RosterTable } from "./RosterTable";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("RosterTable", () => {
  it("sanitizes formula prefixes from roster names before display", async () => {
    vi.spyOn(stationsApi, "roster").mockResolvedValue({
      members: [
        {
          id: "member-1",
          firstName: "=Mary",
          lastName: "-Phiri",
          email: "mary@example.com",
          dispatchStatus: "NOT_SENT",
          hasVoted: false,
        },
      ],
      counts: { total: 1, notSent: 1, queued: 0, sent: 0, failed: 0, voted: 0 },
      total: 1,
      page: 1,
      pageSize: 25,
    });

    render(<RosterTable stationId="station-1" stationStatus="DRAFT" />);

    expect(await screen.findByText("Mary Phiri")).toBeInTheDocument();
    expect(screen.queryByText("=Mary -Phiri")).not.toBeInTheDocument();
  });

  it("renders roster counts and locks controls outside DRAFT", async () => {
    vi.spyOn(stationsApi, "roster").mockResolvedValue({
      members: [
        {
          id: "member-1",
          firstName: "Mary",
          lastName: "Phiri",
          email: "mary@example.com",
          dispatchStatus: "FAILED",
          hasVoted: false,
        },
      ],
      counts: {
        total: 1,
        notSent: 0,
        queued: 0,
        sent: 0,
        failed: 1,
        voted: 0,
      },
      total: 1,
      page: 1,
      pageSize: 25,
    });

    render(<RosterTable stationId="station-1" stationStatus="OPEN" />);

    expect(
      await screen.findByText("The roster is locked because the station is no longer in DRAFT."),
    ).toBeInTheDocument();
    expect(screen.getByText("Mary Phiri")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Resend" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Edit" })).toBeDisabled();
  });

  it("resends a member and reloads the roster", async () => {
    vi.spyOn(stationsApi, "roster").mockResolvedValue({
      members: [
        {
          id: "member-1",
          firstName: "Mary",
          lastName: "Phiri",
          email: "mary@example.com",
          dispatchStatus: "FAILED",
          hasVoted: false,
        },
      ],
      counts: { total: 1, notSent: 0, queued: 0, sent: 0, failed: 1, voted: 0 },
      total: 1,
      page: 1,
      pageSize: 25,
    });
    const resend = vi
      .spyOn(stationsApi, "resendInvitation")
      .mockResolvedValue({ memberId: "member-1", status: "QUEUED" });

    render(<RosterTable stationId="station-1" stationStatus="DRAFT" />);
    fireEvent.click(await screen.findByRole("button", { name: "Resend" }));

    await waitFor(() =>
      expect(resend).toHaveBeenCalledWith("station-1", "member-1"),
    );
  });

  it("sanitizes formula prefixes when committing an inline roster edit", async () => {
    const updateRosterMember = vi
      .spyOn(stationsApi, "updateRosterMember")
      .mockResolvedValue({
        member: {
          id: "member-1",
          firstName: "SUM(1,1)",
          lastName: "Phiri",
          email: "mary@example.com",
          dispatchStatus: "NOT_SENT",
          hasVoted: false,
        },
      });
    vi.spyOn(stationsApi, "roster").mockResolvedValue({
      members: [
        {
          id: "member-1",
          firstName: "Mary",
          lastName: "Phiri",
          email: "mary@example.com",
          dispatchStatus: "NOT_SENT",
          hasVoted: false,
        },
      ],
      counts: { total: 1, notSent: 1, queued: 0, sent: 0, failed: 0, voted: 0 },
      total: 1,
      page: 1,
      pageSize: 25,
    });

    render(<RosterTable stationId="station-1" stationStatus="DRAFT" />);
    fireEvent.click(await screen.findByRole("button", { name: "Edit" }));
    fireEvent.change(screen.getByRole("textbox", { name: "First Name" }), {
      target: { value: "=SUM(1,1)" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() =>
      expect(updateRosterMember).toHaveBeenCalledWith(
        "station-1",
        "member-1",
        {
          firstName: "SUM(1,1)",
          lastName: "Phiri",
          email: "mary@example.com",
        },
      ),
    );
  });
});

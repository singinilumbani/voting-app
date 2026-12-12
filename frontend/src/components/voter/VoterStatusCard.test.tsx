import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { PublicStationDto } from "@/lib/api/schemas";
import { VoterStatusCard } from "./VoterStatusCard";

const push = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push }),
}));

function station(
  status: string,
  voteStartsAt: string | null = null,
): PublicStationDto["station"] {
  return {
    publicId: "station-one",
    name: "Community election",
    mode: "CLOSED_VOTE",
    status,
    voteStartsAt,
    voteEndsAt: null,
    allowAbstain: false,
    resultsVisibility: "CONCEALED",
    categories: [],
  };
}

describe("VoterStatusCard", () => {
  it("shows a scheduled start time for a DRAFT station", () => {
    render(
      <VoterStatusCard
        publicId="station-one"
        station={station("DRAFT", "2026-12-13T10:00:00.000Z")}
      />,
    );

    expect(screen.getByRole("heading", { name: "Voting not open yet" })).toBeVisible();
    expect(screen.getByText(/Voting opens at/)).toBeInTheDocument();
  });

  it("explains closed results and provides a results link", () => {
    render(
      <VoterStatusCard publicId="station-one" station={station("CLOSED")} />,
    );

    expect(screen.getByText(/Results follow the station's results settings/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "View results" }));
    expect(push).toHaveBeenCalledWith("/s/station-one/results");
  });

  it("shows a cancelled notice", () => {
    render(
      <VoterStatusCard publicId="station-one" station={station("CANCELLED")} />,
    );

    expect(
      screen.getByRole("heading", { name: "Polling station cancelled" }),
    ).toBeVisible();
  });
});

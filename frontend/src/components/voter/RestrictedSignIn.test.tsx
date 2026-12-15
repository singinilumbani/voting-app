import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { PublicStationDto } from "@/lib/api/schemas";
import { ApiError } from "@/lib/api/client";
import { votingApi } from "@/lib/api/voting";
import { RestrictedSignIn } from "./RestrictedSignIn";

const push = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push }),
}));

const station: PublicStationDto["station"] = {
  publicId: "station-one",
  name: "Community election",
  mode: "CLOSED_VOTE",
  status: "OPEN",
  voteStartsAt: null,
  voteEndsAt: null,
  allowAbstain: true,
  resultsVisibility: "CONCEALED",
  categories: [],
};

function enterCredentials(email: string, token = "TK-K7QM-2XD9-4HNP") {
  fireEvent.change(screen.getByRole("textbox", { name: "Registered email address" }), {
    target: { value: email },
  });
  fireEvent.change(screen.getByRole("textbox", { name: "Voting token" }), {
    target: { value: token },
  });
  fireEvent.click(screen.getByRole("button", { name: "Enter voting" }));
}

afterEach(() => {
  vi.restoreAllMocks();
  window.localStorage.clear();
  window.sessionStorage.clear();
  push.mockReset();
});

describe("RestrictedSignIn", () => {
  it("enters voting using registered email and token without persisting credentials", async () => {
    render(<RestrictedSignIn publicId="station-one" station={station} />);

    expect(
      screen.getByText(
        "Use the email address the host registered and the token from your invitation email.",
      ),
    ).toBeInTheDocument();
    enterCredentials("member@example.test");

    expect(await screen.findByRole("heading", { name: "Chairperson" })).toBeVisible();
    await waitFor(() =>
      expect(
        window.sessionStorage.getItem(
          "voting-app:ballot-session:station-one",
        ),
      ).toContain("mock-ballot-session"),
    );
    expect(
      window.localStorage.getItem("voting-app:ballot-draft:station-one"),
    ).not.toContain("member@example.test");
    expect(
      window.localStorage.getItem("voting-app:ballot-draft:station-one"),
    ).not.toContain("K7QM2XD94HNP");
    expect(
      window.sessionStorage.getItem("voting-app:ballot-session:station-one"),
    ).not.toContain(
      "member@example.test",
    );
    expect(
      window.sessionStorage.getItem("voting-app:ballot-session:station-one"),
    ).not.toContain(
      "K7QM2XD94HNP",
    );
  });

  it("uses one generic message for unknown email and wrong token", async () => {
    render(<RestrictedSignIn publicId="station-one" station={station} />);
    enterCredentials("missing@example.test");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "The email address or token is incorrect.",
    );
    expect(screen.getByRole("alert")).not.toHaveTextContent("email not found");
    expect(screen.getByRole("alert")).not.toHaveTextContent("token is invalid");
  });

  it("uses the same generic message for an incorrect token", async () => {
    render(<RestrictedSignIn publicId="station-one" station={station} />);
    enterCredentials("member@example.test", "TK-AAAA-AAAA-AAAA");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "The email address or token is incorrect.",
    );
  });

  it("shows the lock duration from the API error parameters", async () => {
    render(<RestrictedSignIn publicId="station-one" station={station} />);
    enterCredentials("locked@example.test");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Try again in 15 minutes.",
    );
  });

  it("does not fall back to alternative lockout parameter names", async () => {
    vi.spyOn(votingApi, "enterBallot").mockRejectedValue(
      new ApiError({
        key: "errors.vote.tokenLocked",
        params: { wait_minutes: 30 },
        status: 423,
      }),
    );
    render(<RestrictedSignIn publicId="station-one" station={station} />);
    enterCredentials("locked@example.test");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Too many unsuccessful attempts. This sign-in is temporarily locked.",
    );
    expect(screen.getByRole("alert")).not.toHaveTextContent("30 minutes");
  });

  it("offers results when the API says the member has already voted", async () => {
    render(<RestrictedSignIn publicId="station-one" station={station} />);
    enterCredentials("already-voted@example.test");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "This voter has already submitted a ballot.",
    );
    fireEvent.click(screen.getByRole("button", { name: "View results" }));
    expect(push).toHaveBeenCalledWith("/s/station-one/results");
  });

  it("normalizes pasted tokens with a TK prefix before submitting", async () => {
    render(<RestrictedSignIn publicId="station-one" station={station} />);
    enterCredentials("member@example.test", "TK-K7QM-2XD9-4HNP");

    expect(await screen.findByRole("heading", { name: "Chairperson" })).toBeVisible();
  });
});

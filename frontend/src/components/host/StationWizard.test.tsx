import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { StationDto } from "@/lib/api/schemas";
import { ApiError } from "@/lib/api/client";
import { stationsApi } from "@/lib/api/stations";
import {
  readStationDraft,
  saveStationDraft,
  type StationWizardDraft,
} from "@/lib/host/station-draft";
import { StationWizard } from "./StationWizard";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

const emptyStation: StationDto = {
  id: "station-1",
  stationId: "station-1",
  publicId: "public-1",
  name: "Community election",
  description: null,
  mode: "PUBLIC_POLL",
  status: "DRAFT",
  allowAbstain: false,
  resultsVisibility: "CONCEALED",
  categories: [],
};

const savedDraft: StationWizardDraft = {
  stationId: "station-1",
  step: 1,
  basics: {
    name: "Community election",
    description: "",
    mode: "CLOSED_VOTE",
    resultsVisibility: "CONCEALED",
    allowAbstain: false,
  },
  voting: { startMode: "NOW", startsAt: "", durationMinutes: "720" },
  pendingCategoryTitle: "",
  pendingCandidate: null,
};

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_APP_URL", "http://localhost:3000");
  window.localStorage.clear();
  vi.spyOn(stationsApi, "create").mockResolvedValue({ station: emptyStation });
  vi.spyOn(stationsApi, "update").mockResolvedValue({ station: emptyStation });
  vi.spyOn(stationsApi, "saveLogo").mockResolvedValue({
    station: emptyStation,
  });
  vi.spyOn(stationsApi, "configureVoting").mockResolvedValue({
    station: emptyStation,
  });
  vi.spyOn(stationsApi, "launch").mockResolvedValue({
    station: { ...emptyStation, status: "OPEN" },
    publicId: "public-1",
    shareLink: "https://example.test/s/public-1",
  });
  vi.spyOn(stationsApi, "createCategory").mockResolvedValue({
    category: { id: "category-1", title: "Chairperson", candidates: [] },
  });
  vi.spyOn(stationsApi, "createCandidate")
    .mockResolvedValueOnce({
      candidate: { id: "candidate-1", name: "Candidate One" },
    })
    .mockResolvedValueOnce({
      candidate: { id: "candidate-2", name: "Candidate Two" },
    });
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  window.localStorage.clear();
});

describe("polling station wizard", () => {
  it("validates station basics and skips the Restricted roster step for an Open station", async () => {
    const { container } = render(<StationWizard />);
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(await screen.findAllByText("Enter a group name.")).toHaveLength(1);

    fireEvent.change(screen.getByRole("textbox", { name: "Group name" }), {
      target: { value: "Community election" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(await screen.findByText("Categories")).toBeInTheDocument();

    fireEvent.change(
      screen.getByRole("textbox", { name: "Category name" }),
      {
        target: { value: "Chairperson" },
      },
    );
    fireEvent.click(screen.getByRole("button", { name: "Add category" }));
    expect(
      await screen.findByRole("heading", { name: "Chairperson" }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Next" }));

    const addCandidate = await screen.findByRole("button", {
      name: "Add candidate to Chairperson",
    });
    fireEvent.click(addCandidate);
    const candidateDialog = screen.getByRole("dialog");
    expect(
      within(candidateDialog).getByText("Category: Chairperson").tagName,
    ).toBe("STRONG");
    expect(
      within(candidateDialog).getByRole("button", {
        name: "Choose candidate image",
      }),
    ).toHaveClass("ui-upload-trigger");
    fireEvent.change(screen.getByRole("textbox", { name: "Candidate name" }), {
      target: { value: "Candidate One" },
    });
    fireEvent.click(
      within(screen.getByRole("dialog")).getByRole("button", { name: "Save" }),
    );
    expect(await screen.findByText("Candidate One")).toBeInTheDocument();
    const editFirst = await screen.findByRole("button", {
      name: "Edit candidate Candidate One",
    });
    expect(editFirst).toHaveTextContent("Edit");
    expect(editFirst).toHaveClass("ui-button--surface");

    fireEvent.click(
      screen.getByRole("button", { name: "Add candidate to Chairperson" }),
    );
    fireEvent.change(screen.getByRole("textbox", { name: "Candidate name" }), {
      target: { value: "Candidate Two" },
    });
    fireEvent.click(
      within(screen.getByRole("dialog")).getByRole("button", { name: "Save" }),
    );
    expect(await screen.findByText("Candidate Two")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Edit candidate Candidate One" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Edit candidate Candidate Two" }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(
      await screen.findByRole("heading", { name: "Voting Window" }),
    ).toBeInTheDocument();
    expect(screen.queryByText("Roster")).not.toBeInTheDocument();
    expect(container.querySelector("svg")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Review and launch" }));
    const launchDialog = await screen.findByRole("dialog", {
      name: "Launch polling station?",
    });
    fireEvent.click(
      within(launchDialog).getByRole("button", {
        name: "Launch Polling Station",
      }),
    );
    expect(
      await screen.findByRole("heading", { name: "Polling station launched" }),
    ).toBeInTheDocument();
    expect(stationsApi.configureVoting).toHaveBeenCalledWith(
      "station-1",
      expect.objectContaining({ startMode: "NOW", durationMinutes: 720 }),
    );
  });

  it("offers resume and discard for a saved browser draft", async () => {
    saveStationDraft(savedDraft);
    vi.spyOn(stationsApi, "get").mockResolvedValue({ station: emptyStation });
    render(<StationWizard />);

    const prompt = await screen.findByRole("dialog", {
      name: "Resume or discard draft",
    });
    fireEvent.click(
      within(prompt).getByRole("button", { name: "Resume draft" }),
    );
    expect(
      await screen.findByRole("heading", { name: "Categories" }),
    ).toBeInTheDocument();
    await waitFor(() => expect(readStationDraft()?.step).toBe(1));
  });

  it("deletes a server DRAFT station and clears local progress", async () => {
    const deleteStation = vi
      .spyOn(stationsApi, "deleteStation")
      .mockResolvedValue(undefined);
    saveStationDraft(savedDraft);
    render(<StationWizard />);
    const prompt = await screen.findByRole("dialog", {
      name: "Resume or discard draft",
    });
    fireEvent.click(
      within(prompt).getByRole("button", { name: "Discard draft" }),
    );

    expect(
      await screen.findByRole("textbox", { name: "Group name" }),
    ).toHaveValue("");
    expect(deleteStation).toHaveBeenCalledWith("station-1");
    expect(readStationDraft()).toBeNull();
  });

  it("shows a translated server error when discarding the server draft fails", async () => {
    vi.spyOn(stationsApi, "deleteStation").mockRejectedValue(
      new ApiError({
        key: "errors.station.delete_failed",
        status: 500,
      }),
    );
    saveStationDraft(savedDraft);
    render(<StationWizard />);
    const prompt = await screen.findByRole("dialog", {
      name: "Resume or discard draft",
    });
    fireEvent.click(
      within(prompt).getByRole("button", { name: "Discard draft" }),
    );

    expect(
      await screen.findByText("The draft polling station could not be deleted."),
    ).toBeVisible();
  });
});

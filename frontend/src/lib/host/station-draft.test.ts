import { describe, expect, it } from "vitest";
import {
  discardStationDraft,
  readStationDraft,
  saveStationDraft,
  type StationWizardDraft,
} from "./station-draft";

const draft: StationWizardDraft = {
  step: 2,
  basics: {
    name: "District vote",
    description: "",
    mode: "CLOSED_VOTE",
    resultsVisibility: "CONCEALED",
    allowAbstain: false,
  },
  voting: { startMode: "NOW", startsAt: "", durationMinutes: "720" },
  pendingCategoryTitle: "",
  pendingCandidate: null,
};

describe("station wizard draft storage", () => {
  it("persists draft values and station id for resuming", () => {
    const storage = window.localStorage;
    saveStationDraft({ ...draft, stationId: "station-1" }, storage);

    expect(readStationDraft(storage)).toEqual({
      ...draft,
      stationId: "station-1",
    });
  });

  it("persists in-progress values and can discard a draft", () => {
    const storage = window.localStorage;
    saveStationDraft(draft, storage);
    expect(readStationDraft(storage)).toEqual(draft);

    discardStationDraft(storage);
    expect(readStationDraft(storage)).toBeNull();
  });

  it("persists the draft session and public IDs", () => {
    const storage = window.localStorage;
    saveStationDraft(
      {
        ...draft,
        draftSessionId: "draft-session-1",
        stationId: "station-1",
        basics: {
          ...draft.basics,
          logoStagingPublicId: "dev/staging/host-1/draft-session-1/logo",
        },
        pendingCandidate: {
          categoryId: "category-1",
          candidateUuid: "candidate-1",
          name: "Candidate One",
          stagingPublicId:
            "dev/staging/host-1/draft-session-1/candidate-1",
        },
      },
      storage,
    );

    expect(readStationDraft(storage)).toEqual(
      expect.objectContaining({
        draftSessionId: "draft-session-1",
        stationId: "station-1",
      }),
    );
  });
});

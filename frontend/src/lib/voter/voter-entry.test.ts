import { describe, expect, it } from "vitest";
import { getVoterEntryRoute } from "./voter-entry";

describe("getVoterEntryRoute", () => {
  it("routes an Open station directly to the ballot", () => {
    expect(
      getVoterEntryRoute({
        publicId: "open-id",
        mode: "PUBLIC_POLL",
        status: "OPEN",
      }),
    ).toBe("/ballot");
  });

  it("routes a Restricted open station to email and token sign-in", () => {
    expect(
      getVoterEntryRoute({
        publicId: "restricted-id",
        mode: "CLOSED_VOTE",
        status: "OPEN",
      }),
    ).toBe("/vote");
  });

  it.each(["DRAFT", "CLOSED", "ARCHIVED", "CANCELLED"])(
    "does not route a %s station into voter activity",
    (status) => {
    expect(
      getVoterEntryRoute({
        publicId: "station-id",
        mode: "CLOSED_VOTE",
        status,
      }),
    ).toBeNull();
    expect(
      getVoterEntryRoute({
        publicId: "station-id",
        mode: "PUBLIC_POLL",
        status,
      }),
    ).toBeNull();
    },
  );
});

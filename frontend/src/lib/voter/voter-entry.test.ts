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

  it("routes a Restricted open station to the temporary sign-in route", () => {
    expect(
      getVoterEntryRoute({
        publicId: "restricted-id",
        mode: "CLOSED_VOTE",
        status: "OPEN",
      }),
    ).toBe("/vote");
  });

  it("does not route Draft or Closed stations into voter activity", () => {
    expect(
      getVoterEntryRoute({
        publicId: "draft-id",
        mode: "CLOSED_VOTE",
        status: "DRAFT",
      }),
    ).toBeNull();
    expect(
      getVoterEntryRoute({
        publicId: "closed-id",
        mode: "PUBLIC_POLL",
        status: "CLOSED",
      }),
    ).toBeNull();
  });
});

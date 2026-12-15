import { describe, expect, it } from "vitest";
import { isStationDetailTab } from "./station-detail-tabs";

describe("station detail tabs", () => {
  it.each(["overview", "candidates", "roster", "analytics", "settings"])(
    "accepts the %s tab",
    (tab) => {
      expect(isStationDetailTab(tab)).toBe(true);
    },
  );

  it.each(["other"])(
    "rejects the unknown %s tab",
    (tab) => {
      expect(isStationDetailTab(tab)).toBe(false);
    },
  );
});

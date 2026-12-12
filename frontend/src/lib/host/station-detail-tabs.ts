export const stationDetailTabIds = [
  "overview",
  "candidates",
  "roster",
  "analytics",
  "settings",
] as const;

export type StationDetailTab = (typeof stationDetailTabIds)[number];

export function isStationDetailTab(value: string): value is StationDetailTab {
  return stationDetailTabIds.some((tab) => tab === value);
}

export type VoterEntryStation = Readonly<{
  publicId: string;
  mode: "PUBLIC_POLL" | "CLOSED_VOTE";
  status: string;
}>;

export function getVoterEntryRoute(
  station: VoterEntryStation,
): "/vote" | "/ballot" | null {
  const status = station.status.toUpperCase();
  if (station.mode === "CLOSED_VOTE") {
    if (status === "OPEN") return "/vote";
  } else if (status === "OPEN") {
    return "/ballot";
  }
  return null;
}


import { z } from "zod";
import { STATION_LIMITS } from "@/lib/shared/station-constants";
import type { StationWizardDraft } from "./station-draft";

export const stationBasicsSchema = z.object({
  name: z.string().trim().min(1),
  description: z.string(),
  mode: z.enum(["PUBLIC_POLL", "CLOSED_VOTE"]),
  resultsVisibility: z.enum(["IMMEDIATE", "CONCEALED"]),
  allowAbstain: z.boolean(),
});

const votingFormSchema = z.object({
  startMode: z.enum(["NOW", "SCHEDULED"]),
  startsAt: z.string(),
  durationMinutes: z.coerce
    .number()
    .int()
    .min(STATION_LIMITS.voting.minimumDurationMinutes)
    .max(STATION_LIMITS.voting.maximumDurationMinutes),
});

export type VotingConfiguration = Readonly<{
  startMode: "NOW" | "SCHEDULED";
  startsAt?: string;
  durationMinutes: number;
}>;

export function parseVotingConfiguration(
  draft: StationWizardDraft,
  now = new Date(),
): VotingConfiguration {
  const parsed = votingFormSchema.parse(draft.voting);
  if (parsed.startMode === "NOW") {
    return {
      startMode: "NOW",
      durationMinutes: parsed.durationMinutes,
    };
  }

  const startsAt = new Date(parsed.startsAt);
  const registrationClose = now;
  const latestAllowed = new Date(
    registrationClose.getTime() +
      STATION_LIMITS.voting.maximumScheduledDays * 86_400_000,
  );
  if (
    Number.isNaN(startsAt.getTime()) ||
    startsAt < registrationClose ||
    startsAt > latestAllowed
  ) {
    throw new z.ZodError([
      {
        code: "custom",
        message: "station.validation.scheduledStart",
        path: ["startsAt"],
      },
    ]);
  }

  return {
    startMode: "SCHEDULED",
    startsAt: startsAt.toISOString(),
    durationMinutes: parsed.durationMinutes,
  };
}

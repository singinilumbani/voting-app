"use client";

import { useRouter } from "next/navigation";
import {
  M3Banner,
  M3Button,
  M3Card,
} from "@/components/ui/primitives";
import type { PublicStationDto } from "@/lib/api/schemas";
import { useT } from "@/lib/i18n";

export function VoterStatusCard({
  publicId,
  station,
}: Readonly<{
  publicId: string;
  station: PublicStationDto["station"];
}>) {
  const t = useT();
  const router = useRouter();
  const status = station.status.toUpperCase();
  const scheduledStart =
    station.voteStartsAt && Number.isFinite(Date.parse(station.voteStartsAt))
      ? new Intl.DateTimeFormat("en-MW", {
          dateStyle: "medium",
          timeStyle: "short",
        }).format(new Date(station.voteStartsAt))
      : null;

  if (status === "CANCELLED") {
    return (
      <main className="voter-page">
        <M3Card className="voter-page__card">
          <h1>{t("voter.states.cancelledTitle")}</h1>
          <M3Banner variant="error">
            {t("voter.states.cancelledDescription")}
          </M3Banner>
        </M3Card>
      </main>
    );
  }

  if (status === "CLOSED" || status === "ARCHIVED") {
    return (
      <main className="voter-page">
        <M3Card className="voter-page__card">
          <h1>{t("voter.vote.closedTitle")}</h1>
          <p>{t("voter.vote.closedDescription")}</p>
          <M3Button
            type="button"
            onClick={() =>
              router.push(`/s/${encodeURIComponent(publicId)}/results`)
            }
          >
            {t("voter.vote.viewResults")}
          </M3Button>
        </M3Card>
      </main>
    );
  }

  return (
    <main className="voter-page">
      <M3Card className="voter-page__card">
        <h1>{t("voter.vote.notOpenTitle")}</h1>
        <p>{t("voter.vote.notOpenDescription")}</p>
        {scheduledStart && (
          <M3Banner variant="info">
            {t("voter.vote.opensAt", { time: scheduledStart })}
          </M3Banner>
        )}
      </M3Card>
    </main>
  );
}

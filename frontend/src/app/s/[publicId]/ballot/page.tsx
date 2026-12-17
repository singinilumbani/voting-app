"use client";

import { Suspense, use, useEffect } from "react";
import { useRouter } from "next/navigation";
import { usePublicStation } from "@/components/voter/PublicStationContext";
import { OpenModeBallot } from "@/components/voter/OpenModeBallot";
import { VoterStatusCard } from "@/components/voter/VoterStatusCard";
import { M3Card, SkeletonLoader } from "@/components/ui/primitives";
import { RouteLoadingFallback } from "@/components/ui/RouteLoadingFallback";
import { useT } from "@/lib/i18n";
import messages from "@/locales/en.json";

export default function PublicPollBallotPage({
  params,
}: Readonly<{ params: Promise<{ publicId: string }> }>) {
  return (
    <Suspense
      fallback={
        <RouteLoadingFallback
          className="voter-page"
          label={messages.voter.vote.loading}
        />
      }
    >
      <PublicPollBallotPageContent params={params} />
    </Suspense>
  );
}

function PublicPollBallotPageContent({
  params,
}: Readonly<{ params: Promise<{ publicId: string }> }>) {
  const t = useT();
  const station = usePublicStation();
  const { publicId } = use(params);
  const router = useRouter();

  useEffect(() => {
    if (station?.mode === "CLOSED_VOTE") {
      router.replace(`/s/${encodeURIComponent(publicId)}/vote`);
    }
  }, [publicId, router, station]);

  if (!station) {
    return (
      <main className="voter-page">
        <M3Card className="voter-page__card">
          <SkeletonLoader label={t("voter.vote.loading")} count={2} />
        </M3Card>
      </main>
    );
  }
  if (station.status.toUpperCase() !== "OPEN") {
    return <VoterStatusCard publicId={publicId} station={station} />;
  }
  if (station.mode === "CLOSED_VOTE") return null;

  return <OpenModeBallot publicId={publicId} station={station} />;
}

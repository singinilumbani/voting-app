"use client";

import { Suspense, use, useEffect } from "react";
import { useRouter } from "next/navigation";
import { usePublicStation } from "@/components/voter/PublicStationContext";
import { getVoterEntryRoute } from "@/lib/voter/voter-entry";
import { VoterStatusCard } from "@/components/voter/VoterStatusCard";
import { M3Card, SkeletonLoader } from "@/components/ui/primitives";
import { RouteLoadingFallback } from "@/components/ui/RouteLoadingFallback";
import { useT } from "@/lib/i18n";
import messages from "@/locales/en.json";

export default function PublicStationPage({
  params,
}: Readonly<{ params: Promise<{ publicId: string }> }>) {
  return (
    <Suspense
      fallback={
        <RouteLoadingFallback
          className="voter-page"
          label={messages.voter.states.loadError}
        />
      }
    >
      <PublicStationPageContent params={params} />
    </Suspense>
  );
}

function PublicStationPageContent({
  params,
}: Readonly<{ params: Promise<{ publicId: string }> }>) {
  const t = useT();
  const router = useRouter();
  const station = usePublicStation();
  const { publicId } = use(params);

  useEffect(() => {
    if (!station) return;
    const route = getVoterEntryRoute(station);
    if (route) router.replace(`/s/${encodeURIComponent(publicId)}${route}`);
  }, [publicId, router, station]);

  if (!station) {
    return (
      <main className="voter-page">
        <M3Card className="voter-page__card">
          <SkeletonLoader label={t("voter.states.loadError")} count={2} />
        </M3Card>
      </main>
    );
  }

  if (getVoterEntryRoute(station)) {
    return (
      <main className="voter-page">
        <M3Card className="voter-page__card">
          <SkeletonLoader label={t("voter.vote.loading")} count={2} />
        </M3Card>
      </main>
    );
  }

  return <VoterStatusCard publicId={publicId} station={station} />;
}

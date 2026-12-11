"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { usePublicStation } from "@/components/voter/PublicStationContext";
import { getVoterEntryRoute } from "@/lib/voter/voter-entry";
import { useT } from "@/lib/i18n";
import { M3Banner } from "@/components/ui/primitives";

export default function PublicStationPage({
  params,
}: Readonly<{ params: Promise<{ publicId: string }> }>) {
  const t = useT();
  const router = useRouter();
  const station = usePublicStation();
  const [publicId, setPublicId] = useState("");

  useEffect(() => {
    let active = true;
    void params.then((value) => {
      if (active) setPublicId(value.publicId);
    });
    return () => {
      active = false;
    };
  }, [params]);

  useEffect(() => {
    if (!station || !publicId) return;
    const route = getVoterEntryRoute(station);
    if (route) router.replace(`/s/${encodeURIComponent(publicId)}${route}`);
  }, [publicId, router, station]);

  if (!station) {
    return (
      <main className="voter-page">
        <M3Banner variant="error">{t("voter.states.loadError")}</M3Banner>
      </main>
    );
  }

  const status = station.status.toUpperCase();
  if (status === "CANCELLED") {
    return (
      <main className="voter-page">
        <M3Banner variant="error">{t("voter.states.cancelledDescription")}</M3Banner>
      </main>
    );
  }
  if (["CLOSED", "ARCHIVED"].includes(status)) {
    return (
      <main className="voter-page">
        <M3Banner variant="info">{t("voter.vote.closedDescription")}</M3Banner>
      </main>
    );
  }
  return (
    <main className="voter-page">
      <M3Banner variant="info">{t("voter.states.notOpenDescription")}</M3Banner>
    </main>
  );
}

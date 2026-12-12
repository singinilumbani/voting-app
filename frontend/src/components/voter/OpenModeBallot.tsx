"use client";

import type { PublicStationDto } from "@/lib/api/schemas";
import { M3Card } from "@/components/ui/primitives";
import { useT } from "@/lib/i18n";
import { candidateImagePublicId } from "@/lib/voter/candidate-image";
import { useDeviceId } from "@/lib/voter/use-device-id";
import { useFingerprint } from "@/lib/voter/use-fingerprint";
import { BallotExperience } from "./BallotExperience";

export function OpenModeBallot({
  publicId,
  station,
}: Readonly<{
  publicId: string;
  station: PublicStationDto["station"];
}>) {
  const t = useT();
  const deviceId = useDeviceId(publicId);
  const fingerprint = useFingerprint();
  const ballot = (station.categories ?? []).map((category) => ({
    id: category.id,
    title: category.title,
    candidates: (category.candidates ?? []).map((candidate) => ({
      id: candidate.id,
      name: candidate.name,
      imagePublicId: candidateImagePublicId(candidate),
    })),
  }));

  if (!deviceId) {
    return (
      <main className="voter-page">
        <M3Card className="voter-page__card">
          <p>{t("voter.deviceUnavailable")}</p>
        </M3Card>
      </main>
    );
  }

  return (
    <BallotExperience
      publicId={publicId}
      station={station}
      ballot={ballot}
      deviceId={deviceId}
      fingerprint={fingerprint}
    />
  );
}

import type { ReactNode } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getT } from "@/lib/i18n";
import { ApiError } from "@/lib/api/client";
import { publicStationConfigApi } from "@/lib/api/public-station-config";
import { PublicStationProvider } from "@/components/voter/PublicStationContext";

export const metadata: Metadata = {
  title: getT()("voter.station.title"),
};

export const instant = false;

export async function getPublicStationConfigOrNotFound(publicId: string) {
  try {
    const result = await publicStationConfigApi.getServer(publicId);
    return result.station;
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      notFound();
    }
    throw error;
  }
}

export default async function PublicStationLayout({
  children,
  params,
}: Readonly<{
  children: ReactNode;
  params: Promise<{ publicId: string }>;
}>) {
  const { publicId } = await params;
  const stationConfig = await getPublicStationConfigOrNotFound(publicId);

  return (
    <PublicStationProvider station={stationConfig}>
      {children}
    </PublicStationProvider>
  );
}

import type { ReactNode } from "react";
import type { Metadata } from "next";
import { getT } from "@/lib/i18n";

export const metadata: Metadata = {
  title: getT()("voter.station.title"),
};
import { notFound } from "next/navigation";
import { publicStationConfigApi } from "@/lib/api/public-station-config";
import { PublicStationProvider } from "@/components/voter/PublicStationContext";

export default async function PublicStationLayout({
  children,
  params,
}: Readonly<{
  children: ReactNode;
  params: Promise<{ publicId: string }>;
}>) {
  const { publicId } = await params;
  let stationConfig;
  try {
    const result = await publicStationConfigApi.getServer(publicId);
    stationConfig = result.station;
  } catch {
    notFound();
  }

  return (
    <PublicStationProvider station={stationConfig}>
      {children}
    </PublicStationProvider>
  );
}

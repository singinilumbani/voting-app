import { Suspense, type ReactNode } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getT } from "@/lib/i18n";
import { ApiError } from "@/lib/api/client";
import { publicStationConfigApi } from "@/lib/api/public-station-config";
import { PublicStationProvider } from "@/components/voter/PublicStationContext";
import { RouteLoadingFallback } from "@/components/ui/RouteLoadingFallback";
import messages from "@/locales/en.json";

export const metadata: Metadata = {
  title: getT()("voter.station.title"),
};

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

type PublicStationLayoutProps = Readonly<{
  children: ReactNode;
  params: Promise<{ publicId: string }>;
}>;

export default function PublicStationLayout({
  children,
  params,
}: PublicStationLayoutProps) {
  return (
    <Suspense
      fallback={
        <RouteLoadingFallback
          className="voter-page"
          label={messages.global.loadingPage}
        />
      }
    >
      <PublicStationLayoutContent params={params}>
        {children}
      </PublicStationLayoutContent>
    </Suspense>
  );
}

async function PublicStationLayoutContent({
  children,
  params,
}: PublicStationLayoutProps) {
  const { publicId } = await params;
  const stationConfig = await getPublicStationConfigOrNotFound(publicId);

  return (
    <PublicStationProvider station={stationConfig}>
      {children}
    </PublicStationProvider>
  );
}

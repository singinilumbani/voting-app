import type { ReactNode } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { getT } from "@/lib/i18n";
import { ApiError } from "@/lib/api/client";
import { publicStationConfigApi } from "@/lib/api/public-station-config";
import { PublicStationProvider } from "@/components/voter/PublicStationContext";

export const metadata: Metadata = {
  title: getT()("voter.station.title"),
};

/*
 * The station existence check must block before any Suspense boundary renders
 * so a missing station can still commit a real HTTP 404 status. Next.js 16
 * cannot change the status once a streaming shell has been sent, so this
 * segment opts out of instant-navigation validation instead of streaming.
 * `connection()` marks the segment dynamic at request time so prerendering
 * never evaluates unstable values such as `Date.now()`.
 */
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

type PublicStationLayoutProps = Readonly<{
  children: ReactNode;
  params: Promise<{ publicId: string }>;
}>;

export default async function PublicStationLayout({
  children,
  params,
}: PublicStationLayoutProps) {
  await connection();
  const { publicId } = await params;
  const stationConfig = await getPublicStationConfigOrNotFound(publicId);

  return (
    <PublicStationProvider station={stationConfig}>
      {children}
    </PublicStationProvider>
  );
}

import { Suspense } from "react";
import { notFound } from "next/navigation";
import { StationDetailRoute } from "@/components/host/StationDetail";
import { RouteLoadingFallback } from "@/components/ui/RouteLoadingFallback";
import { isStationDetailTab } from "@/lib/host/station-detail-tabs";
import messages from "@/locales/en.json";

type StationDetailTabPageProps = Readonly<{
  params: Promise<{ id: string; tab: string }>;
}>;

export default function StationDetailTabPage({
  params,
}: StationDetailTabPageProps) {
  return (
    <Suspense
      fallback={
        <RouteLoadingFallback
          className="host-page"
          label={messages.host.loading}
        />
      }
    >
      <StationDetailTabPageContent params={params} />
    </Suspense>
  );
}

async function StationDetailTabPageContent({
  params,
}: StationDetailTabPageProps) {
  const { id, tab } = await params;
  if (!isStationDetailTab(tab)) notFound();

  return <StationDetailRoute stationId={id} activeTab={tab} />;
}

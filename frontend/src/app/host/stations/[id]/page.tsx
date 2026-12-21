import { Suspense } from "react";
import { StationDetailRoute } from "@/components/host/StationDetail";
import { RouteLoadingFallback } from "@/components/ui/RouteLoadingFallback";
import messages from "@/locales/en.json";

type StationDetailPageProps = Readonly<{
  params: Promise<{ id: string }>;
}>;

export default function StationDetailPage({
  params,
}: StationDetailPageProps) {
  return (
    <Suspense
      fallback={
        <RouteLoadingFallback
          className="host-page"
          label={messages.host.loading}
        />
      }
    >
      <StationDetailPageContent params={params} />
    </Suspense>
  );
}

async function StationDetailPageContent({
  params,
}: StationDetailPageProps) {
  const { id } = await params;
  return <StationDetailRoute stationId={id} activeTab="overview" />;
}

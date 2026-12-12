import { notFound } from "next/navigation";
import { StationDetailRoute } from "@/components/host/StationDetail";
import { isStationDetailTab } from "@/lib/host/station-detail-tabs";

export const instant = false;

type StationDetailTabPageProps = Readonly<{
  params: Promise<{ id: string; tab: string }>;
}>;

export default async function StationDetailTabPage({
  params,
}: StationDetailTabPageProps) {
  const { id, tab } = await params;
  if (!isStationDetailTab(tab)) notFound();

  return <StationDetailRoute stationId={id} activeTab={tab} />;
}

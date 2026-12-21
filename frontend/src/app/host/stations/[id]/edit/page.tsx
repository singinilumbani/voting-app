import { Suspense } from "react";
import { HostShell, SessionGate } from "@/components/host/HostPages";
import { StationWizard } from "@/components/host/StationWizard";
import { RouteLoadingFallback } from "@/components/ui/RouteLoadingFallback";
import messages from "@/locales/en.json";

type EditStationPageProps = Readonly<{
  params: Promise<{ id: string }>;
  searchParams: Promise<{ resume?: string }>;
}>;

export default function EditStationPage({
  params,
  searchParams,
}: EditStationPageProps) {
  return (
    <Suspense
      fallback={
        <RouteLoadingFallback
          className="host-page"
          label={messages.host.loading}
        />
      }
    >
      <EditStationPageContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function EditStationPageContent({
  params,
  searchParams,
}: EditStationPageProps) {
  const [{ id }, { resume }] = await Promise.all([params, searchParams]);
  return (
    <SessionGate>
      <HostShell>
        <StationWizard
          initialStationId={id}
          resumeSavedDraft={resume === "1"}
        />
      </HostShell>
    </SessionGate>
  );
}

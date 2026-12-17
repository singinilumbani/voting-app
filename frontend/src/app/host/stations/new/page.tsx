import { Suspense } from "react";
import { HostShell, SessionGate } from "@/components/host/HostPages";
import { StationWizard } from "@/components/host/StationWizard";
import { RouteLoadingFallback } from "@/components/ui/RouteLoadingFallback";
import messages from "@/locales/en.json";

type NewStationPageProps = Readonly<{
  searchParams: Promise<{ resume?: string }>;
}>;

export default function NewStationPage({
  searchParams,
}: NewStationPageProps) {
  return (
    <Suspense
      fallback={
        <RouteLoadingFallback
          className="host-page"
          label={messages.host.loading}
        />
      }
    >
      <NewStationPageContent searchParams={searchParams} />
    </Suspense>
  );
}

async function NewStationPageContent({
  searchParams,
}: NewStationPageProps) {
  const { resume } = await searchParams;
  return (
    <SessionGate>
      <HostShell>
        <StationWizard resumeSavedDraft={resume === "1"} />
      </HostShell>
    </SessionGate>
  );
}

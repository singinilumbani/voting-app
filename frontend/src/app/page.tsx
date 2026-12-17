import { Suspense } from "react";
import {
  LandingPage,
  LandingPageWithSearchParams,
} from "@/components/auth/LandingPage";
import { AppProviders } from "@/lib/query-provider";

export default function HomePage() {
  return (
    <AppProviders>
      <Suspense fallback={<LandingPage />}>
        <LandingPageWithSearchParams />
      </Suspense>
    </AppProviders>
  );
}

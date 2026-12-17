import { Suspense } from "react";
import { VerifyEmailPage } from "@/components/auth/AuthPages";
import { RouteLoadingFallback } from "@/components/ui/RouteLoadingFallback";
import messages from "@/locales/en.json";
import type { Metadata } from "next";
export const metadata: Metadata = { title: "Verify email" };

type SearchParams = Readonly<{
  token?: string | string[];
}>;

export default function VerifyEmailRoute({
  searchParams,
}: Readonly<{ searchParams: Promise<SearchParams> }>) {
  return (
    <Suspense
      fallback={
        <RouteLoadingFallback
          className="global-status-page"
          label={messages.global.loadingPage}
        />
      }
    >
      <VerifyEmailRouteContent searchParams={searchParams} />
    </Suspense>
  );
}

async function VerifyEmailRouteContent({
  searchParams,
}: Readonly<{ searchParams: Promise<SearchParams> }>) {
  const params = await searchParams;
  const token = typeof params.token === "string" ? params.token : undefined;
  return <VerifyEmailPage token={token} />;
}

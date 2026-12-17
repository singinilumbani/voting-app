import { Suspense } from "react";
import { ResetPasswordPage } from "@/components/auth/AuthPages";
import { RouteLoadingFallback } from "@/components/ui/RouteLoadingFallback";
import messages from "@/locales/en.json";
import type { Metadata } from "next";
export const metadata: Metadata = { title: "Reset password" };

type SearchParams = Readonly<{
  token?: string | string[];
}>;

export default function ResetPasswordRoute({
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
      <ResetPasswordRouteContent searchParams={searchParams} />
    </Suspense>
  );
}

async function ResetPasswordRouteContent({
  searchParams,
}: Readonly<{ searchParams: Promise<SearchParams> }>) {
  const params = await searchParams;
  const token = typeof params.token === "string" ? params.token : undefined;
  return <ResetPasswordPage token={token} />;
}

import { NextResponse, type NextRequest } from "next/server";
import { isStationDetailTab } from "@/lib/host/station-detail-tabs";
import { getProxySecret } from "@/lib/server-env";

const startupProxySecret = getProxySecret();

export function proxy(request: NextRequest) {
  if (
    request.nextUrl.pathname === "/api/v1" ||
    request.nextUrl.pathname.startsWith("/api/v1/")
  ) {
    const requestHeaders = new Headers(request.headers);
    if (startupProxySecret) {
      requestHeaders.set("x-proxy-secret", startupProxySecret);
    }
    return NextResponse.next({
      request: { headers: requestHeaders },
    });
  }

  const stationTabMatch = request.nextUrl.pathname.match(
    /^\/host\/stations\/[^/]+\/([^/]+)\/?$/,
  );
  const stationTab = stationTabMatch?.[1];
  if (stationTab !== undefined && !isStationDetailTab(stationTab)) {
    return NextResponse.rewrite(
      new URL("/__missing_station_tab", request.url),
      { status: 404 },
    );
  }

  if (request.cookies.has("host_session")) return NextResponse.next();
  const landingPage = request.nextUrl.clone();
  landingPage.pathname = "/";
  landingPage.search = "";
  return NextResponse.redirect(landingPage);
}

export const config = {
  matcher: ["/api/v1/:path*", "/host/:path*"],
};

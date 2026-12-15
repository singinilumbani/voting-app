import { NextResponse, type NextRequest } from "next/server";
import { isStationDetailTab } from "@/lib/host/station-detail-tabs";

export function middleware(request: NextRequest) {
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
  matcher: ["/host/:path*"],
};

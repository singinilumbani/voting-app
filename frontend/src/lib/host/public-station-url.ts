import { getPublicEnv } from "@/lib/env";

export function publicStationUrl(publicId: string): string {
  const appUrl = getPublicEnv().NEXT_PUBLIC_APP_URL;
  if (!appUrl) {
    throw new Error("NEXT_PUBLIC_APP_URL is required.");
  }
  return new URL(
    `/s/${encodeURIComponent(publicId)}`,
    appUrl,
  ).toString();
}

import { headers } from "next/headers";
import { getProxySecret, getServerEnv } from "@/lib/server-env";
import {
  apiFetchWithBase,
  apiFetchText,
  type ApiRequestOptions,
} from "./client";
import type { z } from "zod";

function getServerApiBaseUrl(): string {
  const env = getServerEnv();
  if (env.NEXT_PUBLIC_API_MODE === "mock") {
    throw new Error("Server API requests are unavailable in mock mode.");
  }
  const baseUrl =
    env.NEXT_PUBLIC_API_MODE === "proxy"
      ? env.API_PROXY_TARGET
      : env.NEXT_PUBLIC_API_URL;
  if (!baseUrl) {
    throw new Error("API_PROXY_TARGET is required for server API requests.");
  }
  return baseUrl;
}

async function incomingCookieHeader(): Promise<string | undefined> {
  const requestHeaders = await headers();
  return requestHeaders.get("cookie") ?? undefined;
}

function addProxySecret(requestHeaders: Headers): void {
  const secret = getProxySecret();
  if (secret) requestHeaders.set("x-proxy-secret", secret);
}

export async function serverApiFetch<T>(
  path: string,
  schema: z.ZodType<T>,
  options: ApiRequestOptions = {},
): Promise<T> {
  const requestHeaders = new Headers(options.headers);
  const cookie = await incomingCookieHeader();
  if (cookie) requestHeaders.set("cookie", cookie);
  addProxySecret(requestHeaders);

  return apiFetchWithBase(
    path,
    schema,
    { ...options, headers: requestHeaders },
    getServerApiBaseUrl(),
  );
}

export async function serverApiFetchText(
  path: string,
  options: ApiRequestOptions = {},
): Promise<string> {
  const requestHeaders = new Headers(options.headers);
  const cookie = await incomingCookieHeader();
  if (cookie) requestHeaders.set("cookie", cookie);
  addProxySecret(requestHeaders);

  return apiFetchText(
    path,
    { ...options, headers: requestHeaders },
    getServerApiBaseUrl(),
  );
}

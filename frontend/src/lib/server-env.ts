import { z } from "zod";
import { publicEnvSchema } from "./env";

const serverEnvSchema = publicEnvSchema.extend({
  API_PROXY_TARGET: z.string().url().optional(),
  API_PROXY_SECRET: z.string().min(1).optional(),
  MOCK_PUBLIC_CONFIG: z.enum(["0", "1"]).optional(),
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

export function getServerEnv(): ServerEnv {
  const parsed = serverEnvSchema.safeParse({
    NEXT_PUBLIC_ENV: process.env.NEXT_PUBLIC_ENV,
    NEXT_PUBLIC_API_MODE: process.env.NEXT_PUBLIC_API_MODE,
    NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL,
    NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL,
    NEXT_PUBLIC_ENABLE_MOCKS: process.env.NEXT_PUBLIC_ENABLE_MOCKS,
    NEXT_PUBLIC_ENABLE_PAYMENTS: process.env.NEXT_PUBLIC_ENABLE_PAYMENTS,
    API_PROXY_TARGET: process.env.API_PROXY_TARGET,
    API_PROXY_SECRET: process.env.API_PROXY_SECRET,
    MOCK_PUBLIC_CONFIG: process.env.MOCK_PUBLIC_CONFIG,
  });

  if (!parsed.success) throw parsed.error;
  if (
    parsed.data.NEXT_PUBLIC_API_MODE === "direct" &&
    !parsed.data.NEXT_PUBLIC_API_URL
  ) {
    throw new Error("NEXT_PUBLIC_API_URL is required in direct API mode.");
  }
  return parsed.data;
}

let proxySecretWarningEmitted = false;

export function getProxySecret(): string | undefined {
  const env = getServerEnv();
  if (env.NEXT_PUBLIC_API_MODE !== "proxy") return undefined;
  if (env.API_PROXY_SECRET) return env.API_PROXY_SECRET;
  if (!proxySecretWarningEmitted) {
    console.warn(
      "API_PROXY_SECRET is not configured; x-proxy-secret will be omitted.",
    );
    proxySecretWarningEmitted = true;
  }
  return undefined;
}

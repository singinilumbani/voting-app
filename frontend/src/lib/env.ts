import { z } from "zod";

export const publicEnvSchema = z.object({
  NEXT_PUBLIC_ENV: z
    .enum(["development", "test", "staging", "production"])
    .default("development"),
  NEXT_PUBLIC_API_MODE: z.enum(["proxy", "direct", "mock"]).default("proxy"),
  NEXT_PUBLIC_API_URL: z.string().url().optional(),
  NEXT_PUBLIC_APP_URL: z.string().url().optional(),
  NEXT_PUBLIC_ENABLE_MOCKS: z.enum(["true", "false"]).default("false"),
  NEXT_PUBLIC_ENABLE_PAYMENTS: z.enum(["true", "false"]).default("false"),
  NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME: z.string().min(1).optional(),
});

export type PublicEnv = z.infer<typeof publicEnvSchema>;

export function getPublicEnv(): PublicEnv {
  const parsed = publicEnvSchema.safeParse({
    NEXT_PUBLIC_ENV: process.env.NEXT_PUBLIC_ENV,
    NEXT_PUBLIC_API_MODE: process.env.NEXT_PUBLIC_API_MODE,
    NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL,
    NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL,
    NEXT_PUBLIC_ENABLE_MOCKS: process.env.NEXT_PUBLIC_ENABLE_MOCKS,
    NEXT_PUBLIC_ENABLE_PAYMENTS: process.env.NEXT_PUBLIC_ENABLE_PAYMENTS,
    NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME:
      process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME,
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

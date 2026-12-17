import { z } from "zod";
import { apiFetch } from "./client";
import { publicStationResponseSchema } from "./schemas";
import { serverApiFetch } from "./server";
import { getServerEnv } from "@/lib/server-env";

function lighthouseMockStation(publicId: string) {
  return {
    station: {
      publicId,
      name: "Local Lighthouse Station",
      mode: "PUBLIC_POLL" as const,
      status: "OPEN" as const,
      voteStartsAt: null,
      voteEndsAt: null,
      allowAbstain: true,
      resultsVisibility: "CONCEALED" as const,
      categories: [
        {
          id: "00000000-0000-4000-8000-000000000101",
          title: "Chairperson",
          candidates: [
            {
              id: "00000000-0000-4000-8000-000000000201",
              name: "Candidate One",
              cloudinaryPublicId: null,
              imageUrl: null,
              picture: null,
            },
          ],
        },
      ],
    },
  };
}

export const publicStationConfigApi = {
  get(publicId: string) {
    const id = z.string().min(1).parse(publicId);
    return apiFetch(
      `/api/v1/public/stations/${encodeURIComponent(id)}`,
      publicStationResponseSchema,
    );
  },
  async getServer(publicId: string) {
    const id = z.string().min(1).parse(publicId);
    const env = getServerEnv();
    const browserMocksEnabled =
      env.NEXT_PUBLIC_API_MODE === "mock" &&
      env.NEXT_PUBLIC_ENABLE_MOCKS === "true" &&
      (env.NEXT_PUBLIC_ENV === "development" ||
        env.NEXT_PUBLIC_ENV === "test");
    if (
      env.MOCK_PUBLIC_CONFIG === "1" ||
      browserMocksEnabled
    ) {
      if (env.NEXT_PUBLIC_ENV === "production") {
        throw new Error("MOCK_PUBLIC_CONFIG is forbidden in production.");
      }
      return lighthouseMockStation(id);
    }
    const cacheOptions = {
      next: { revalidate: 30 },
    };
    return serverApiFetch(
      `/api/v1/public/stations/${encodeURIComponent(id)}`,
      publicStationResponseSchema,
      cacheOptions,
    );
  },
};

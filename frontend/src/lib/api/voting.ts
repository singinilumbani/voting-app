import { z } from "zod";
import { apiFetch } from "./client";
import {
  ballotEntrySchema,
  ballotSubmitSchema,
  voteResultsSchema,
} from "./schemas";

const selectionsSchema = z.array(
  z.object({
    categoryId: z.string().uuid(),
    candidateId: z.union([z.string().uuid(), z.literal("ABSTAIN")]),
  }),
);
const publicIdSchema = z.string().min(1);

export const votingApi = {
  enterBallot(publicId: string, input: { email: string; token: string }) {
    const id = publicIdSchema.parse(publicId);
    const body = z
      .object({
        email: z.string().trim().email().max(254),
        token: z.string().min(1),
      })
      .parse(input);
    return apiFetch(
      `/api/v1/public/stations/${encodeURIComponent(id)}/vote/enter`,
      ballotEntrySchema,
      { method: "POST", body },
    );
  },
  submitBallot(
    publicId: string,
    selections: z.infer<typeof selectionsSchema>,
    authorization?: string,
    publicPollDetails?: { deviceUuid: string; fingerprintHash: string },
  ) {
    const id = publicIdSchema.parse(publicId);
    const parsedSelections = selectionsSchema.parse(selections);
    const pollDetails = publicPollDetails
      ? z
          .object({
            deviceUuid: z.string().uuid(),
            fingerprintHash: z.string(),
          })
          .parse(publicPollDetails)
      : undefined;
    const headers = new Headers();
    if (authorization) headers.set("Authorization", `Bearer ${authorization}`);
    return apiFetch(
      `/api/v1/public/stations/${encodeURIComponent(id)}/vote/submit`,
      ballotSubmitSchema,
      {
        method: "POST",
        headers,
        body: { selections: parsedSelections, ...pollDetails },
      },
    );
  },
  results(publicId: string, resultsAccessToken?: string) {
    const id = publicIdSchema.parse(publicId);
    const headers = new Headers();
    if (resultsAccessToken) {
      headers.set(
        "Authorization",
        `Bearer ${z.string().min(1).parse(resultsAccessToken)}`,
      );
    }
    return apiFetch(
      `/api/v1/public/stations/${encodeURIComponent(id)}/results`,
      voteResultsSchema,
      { headers },
    );
  },
};

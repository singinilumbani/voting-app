import { z } from "zod";

export const hostDtoSchema = z.object({
  id: z.string(),
  username: z.string(),
  email: z.string(),
  accountType: z.enum(["TEMPORARY", "LONG_TERM"]),
  plan: z.string(),
  createdAt: z.string(),
  purgeAt: z.string().nullable(),
  lastLoginAt: z.string().nullable(),
});

export const hostResponseSchema = z.object({ host: hostDtoSchema });
export const profileUpdateResponseSchema = hostResponseSchema.extend({
  verificationRequired: z.boolean(),
});

export const authStatusSchema = z.object({ messageKey: z.string() });
export const emptyResponseSchema = z.undefined();

export const candidateSchema = z
  .object({
    id: z.string(),
    name: z.string(),
    imageUrl: z.string().url().nullable().optional(),
    picture: z.string().url().nullable().optional(),
    cloudinaryPublicId: z.string().nullable().optional(),
    cloudinary_public_id: z.string().nullable().optional(),
  })
  .passthrough();

export const categorySchema = z
  .object({
    id: z.string(),
    title: z.string(),
    candidates: z.array(candidateSchema).optional(),
  })
  .passthrough();

export const stationSchema = z
  .object({
    id: z.string().optional(),
    stationId: z.string().optional(),
    publicId: z.string(),
    name: z.string(),
    description: z.string().nullable().optional(),
    mode: z.enum(["PUBLIC_POLL", "CLOSED_VOTE"]),
    status: z.string(),
    voteStartsAt: z.string().nullable().optional(),
    voteEndsAt: z.string().nullable().optional(),
    allowAbstain: z.boolean().optional(),
    resultsVisibility: z.enum(["IMMEDIATE", "CONCEALED"]).optional(),
    scheduled: z.boolean().optional(),
    ballotsCast: z.number().int().nonnegative().optional(),
    votingDurationMinutes: z.number().int().positive().optional(),
    logoPublicId: z.string().nullable().optional(),
    logo_public_id: z.string().nullable().optional(),
    categories: z.array(categorySchema).optional(),
  })
  .passthrough();

export const stationResponseSchema = z.object({
  station: stationSchema,
});

export const stationListSchema = z.object({
  stations: z.array(stationSchema),
});

export const publicStationResponseSchema = z.object({
  station: z
    .object({
      publicId: z.string(),
      name: z.string(),
      mode: z.enum(["PUBLIC_POLL", "CLOSED_VOTE"]),
      status: z.string(),
      voteStartsAt: z.string().nullable(),
      voteEndsAt: z.string().nullable(),
      allowAbstain: z.boolean(),
      resultsVisibility: z.enum(["IMMEDIATE", "CONCEALED"]),
      categories: z.array(categorySchema).optional(),
    })
    .passthrough(),
});

export const analyticsSnapshotSchema = z
  .object({
    stationId: z.string(),
    stationName: z.string(),
    stationMode: z.enum(["CLOSED_VOTE", "PUBLIC_POLL"]),
    status: z.string(),
    state: z.enum(["WAITING", "LIVE", "FINAL"]),
    ballotsCast: z.number().int().nonnegative(),
    rosterSize: z.number().int().nonnegative().nullable(),
    turnoutPercent: z.number().nullable().optional(),
    invitationCounts: z
      .object({
        sent: z.number().int().nonnegative(),
        queued: z.number().int().nonnegative(),
        failed: z.number().int().nonnegative(),
        notSent: z.number().int().nonnegative(),
      })
      .nullable(),
    possibleDuplicates: z.number().int().nonnegative(),
    timeRemainingSeconds: z.number().int().nonnegative().nullable(),
    categories: z.array(
      z.object({
        categoryId: z.string(),
        title: z.string(),
        candidates: z.array(
          z.object({
            candidateId: z.string(),
            name: z.string(),
            publicId: z.string().nullable(),
            count: z.number().int().nonnegative(),
            percentage: z.number().nonnegative().max(100),
            isLeader: z.boolean(),
            isTie: z.boolean(),
          }),
        ),
        abstainCount: z.number().int().nonnegative(),
        abstainPercent: z.number().nonnegative().max(100),
        abstentions: z.number().int().nonnegative(),
      }),
    ),
    abstentions: z.number().int().nonnegative(),
    lastUpdated: z.string().datetime({ offset: true }),
  })
  .passthrough()
  .refine(
    (snapshot) =>
      snapshot.stationMode !== "CLOSED_VOTE" ||
      (snapshot.rosterSize !== null && snapshot.invitationCounts !== null),
    "Restricted analytics require roster and invitation counts.",
  );

export const analyticsAuditSchema = z.object({
  events: z.array(
    z.object({
      checkedInAt: z.string().datetime(),
    }),
  ),
  limit: z.number().int().nonnegative(),
});
export const analyticsExportSchema = z.string().refine((value) => {
  const header = value.replace(/^\uFEFF/, "").split(/\r?\n/, 1)[0];
  return header === "category,candidate,votes,percentage,is_leader,is_tie";
});

export const ballotEntrySchema = z.object({
  alreadyVoted: z.boolean(),
  ballotSession: z.string(),
  expiresAt: z.string(),
  ballot: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      candidates: z.array(
        z.object({
          id: z.string(),
          name: z.string(),
          imageUrl: z.string().nullable().optional(),
          cloudinaryPublicId: z.string().nullable().optional(),
          cloudinary_public_id: z.string().nullable().optional(),
        }),
      ),
    }),
  ),
});

export const ballotSubmitSchema = z.object({
  confirmation: z.string(),
  resultsAccessToken: z.string().optional(),
});

export const stationCategoryResponseSchema = z.object({
  category: categorySchema,
});
export const stationCategoriesResponseSchema = z.object({
  categories: z.array(categorySchema),
});
export const candidateResponseSchema = z.object({
  candidate: candidateSchema,
});
export const launchStationResponseSchema = z.object({
  station: stationSchema,
  publicId: z.string(),
  shareLink: z.string().url(),
  warningKey: z.string().optional(),
});
export const rosterMemberSchema = z.object({
  id: z.string(),
  firstName: z.string(),
  lastName: z.string(),
  email: z.string(),
  dispatchStatus: z.enum(["NOT_SENT", "QUEUED", "SENT", "FAILED"]),
  dispatchAttempts: z.number().int().nonnegative().optional(),
  lastDispatchError: z.string().nullable().optional(),
  hasVoted: z.boolean(),
});
export const rosterResponseSchema = z.object({
  members: z.array(rosterMemberSchema),
  counts: z.object({
    total: z.number().int().nonnegative(),
    notSent: z.number().int().nonnegative(),
    queued: z.number().int().nonnegative(),
    sent: z.number().int().nonnegative(),
    failed: z.number().int().nonnegative(),
    voted: z.number().int().nonnegative(),
  }),
  total: z.number().int().nonnegative(),
  page: z.number().int().positive(),
  pageSize: z.number().int().positive(),
});
export const rosterImportResponseSchema = z.object({
  stored: z.number().int().nonnegative(),
  invalid: z.array(
    z.object({
      index: z.number().int().nonnegative(),
      errors: z.array(z.string()),
    }),
  ),
});
export const rosterMemberResponseSchema = z.object({
  member: rosterMemberSchema,
});
export const invitationStatusSchema = z.object({
  counts: z.object({
    total: z.number().int().nonnegative(),
    notSent: z.number().int().nonnegative(),
    queued: z.number().int().nonnegative(),
    sent: z.number().int().nonnegative(),
    failed: z.number().int().nonnegative(),
  }),
  queuePending: z.union([
    z.boolean(),
    z.number().transform((count) => count > 0),
  ]),
  estimatedDailyCapacity: z.number().int().nonnegative(),
});
export const dispatchResponseSchema = z.object({
  notSent: z.number().int().nonnegative(),
  queued: z.number().int().nonnegative(),
  sent: z.number().int().nonnegative(),
  failed: z.number().int().nonnegative(),
  queuePending: z.boolean().optional(),
});
export const resendResponseSchema = z.object({
  memberId: z.string(),
  status: z.literal("QUEUED"),
});
export const uploadSignatureSchema = z.object({
  kind: z.enum(["candidate_photo", "host_branding"]),
  cloudName: z.string().min(1).optional(),
  apiKey: z.string().min(1),
  timestamp: z.number().int().positive(),
  signature: z.string().min(1),
  publicId: z.string().min(1),
  assetFolder: z.string().min(1),
  uploadPreset: z.string().min(1),
  overwrite: z.boolean(),
  tags: z.string(),
  allowedFormats: z.string(),
  maxBytes: z.number().int().positive(),
  constraints: z.object({
    maxBytes: z.number().int().positive(),
  }),
});
export const activityItemSchema = z.object({
  id: z.string().uuid(),
  pollingStationId: z.string().uuid(),
  actorUserId: z.string().uuid().nullable(),
  eventType: z.string().min(1),
  createdAt: z.string().datetime(),
});
export const activityLogResponseSchema = z.object({
  activity: z.array(activityItemSchema),
});
export const startVotingResponseSchema = z.discriminatedUnion(
  "requiresConfirmation",
  [
    z.object({
      requiresConfirmation: z.literal(true),
      warningKey: z.string(),
      pendingCount: z.number(),
      unsentCount: z.number(),
    }),
    z.object({
      requiresConfirmation: z.literal(false),
      station: stationSchema,
    }),
  ],
);
export const voteResultsSchema = z.array(
  z.object({
    id: z.string(),
    title: z.string(),
    candidates: z.array(candidateSchema),
    results: z.array(
      z.object({
        candidateId: z.string(),
        count: z.number().int().nonnegative(),
        percentage: z.number().nonnegative().max(100),
        isLeader: z.boolean(),
        isTie: z.boolean(),
      }),
    ),
    abstainCount: z.number().int().nonnegative(),
    abstainPercent: z.number().nonnegative().max(100),
    abstentions: z.number().int().nonnegative().optional(),
  }),
);

export type HostDto = z.infer<typeof hostDtoSchema>;
export type StationDto = z.infer<typeof stationSchema>;
export type PublicStationDto = z.infer<typeof publicStationResponseSchema>;
export type AnalyticsSnapshot = z.infer<typeof analyticsSnapshotSchema>;
export type AnalyticsAudit = z.infer<typeof analyticsAuditSchema>;
export type ActivityLog = z.infer<typeof activityLogResponseSchema>;

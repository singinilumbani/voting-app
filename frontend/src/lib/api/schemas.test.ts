import { describe, expect, it } from "vitest";
import {
  analyticsSnapshotSchema,
  invitationStatusSchema,
  rosterResponseSchema,
  uploadSignatureSchema,
} from "./schemas";

const openSnapshot = {
  stationId: "station-open",
  stationName: "Community election",
  stationMode: "PUBLIC_POLL",
  status: "OPEN",
  state: "LIVE",
  ballotsCast: 17,
  rosterSize: null,
  turnoutPercent: null,
  invitationCounts: null,
  possibleDuplicates: 0,
  timeRemainingSeconds: 180,
  categories: [
    {
      categoryId: "category-chair",
      title: "Chairperson",
      abstainCount: 2,
      abstainPercent: 10,
      abstentions: 2,
      candidates: [
        {
          candidateId: "candidate-a",
          name: "Candidate A",
          publicId: null,
          count: 15,
          percentage: 90,
          isLeader: true,
          isTie: false,
        },
      ],
    },
  ],
  abstentions: 2,
  lastUpdated: "2026-12-17T10:00:00.000Z",
};

describe("analyticsSnapshotSchema", () => {
  it("accepts the documented nullable Open/Public Poll payload", () => {
    const parsed = analyticsSnapshotSchema.parse(openSnapshot);

    expect(parsed.stationMode).toBe("PUBLIC_POLL");
    expect(parsed.rosterSize).toBeNull();
    expect(parsed.turnoutPercent).toBeNull();
    expect(parsed.invitationCounts).toBeNull();
    expect(parsed.timeRemainingSeconds).toBe(180);
  });

  it("accepts Restricted metrics and an empty roster", () => {
    const restricted = analyticsSnapshotSchema.parse({
      ...openSnapshot,
      stationId: "station-restricted",
      stationMode: "CLOSED_VOTE",
      rosterSize: 20,
      turnoutPercent: 85,
      invitationCounts: { sent: 18, queued: 1, failed: 0, notSent: 1 },
    });
    const zeroVotes = analyticsSnapshotSchema.parse({
      ...openSnapshot,
      stationMode: "CLOSED_VOTE",
      ballotsCast: 0,
      rosterSize: 0,
      turnoutPercent: 0,
      invitationCounts: { sent: 0, queued: 0, failed: 0, notSent: 0 },
      timeRemainingSeconds: null,
      abstentions: 0,
      categories: [
        {
          ...openSnapshot.categories[0]!,
          abstainCount: 0,
          abstainPercent: 0,
          abstentions: 0,
          candidates: [
            {
              ...openSnapshot.categories[0]!.candidates[0]!,
              count: 0,
              percentage: 0,
              isLeader: false,
            },
          ],
        },
      ],
    });

    expect(restricted.rosterSize).toBe(20);
    expect(restricted.invitationCounts?.sent).toBe(18);
    expect(zeroVotes.ballotsCast).toBe(0);
    expect(zeroVotes.rosterSize).toBe(0);
    expect(zeroVotes.turnoutPercent).toBe(0);
    expect(zeroVotes.timeRemainingSeconds).toBeNull();
  });

  it("allows the optional turnout percentage when absent", () => {
    const { turnoutPercent, ...withoutTurnout } = openSnapshot;
    void turnoutPercent;
    expect(
      analyticsSnapshotSchema.parse(withoutTurnout).turnoutPercent,
    ).toBeUndefined();
  });
});

describe("invitationStatusSchema", () => {
  const counts = { total: 3, notSent: 1, queued: 1, sent: 1, failed: 0 };

  it.each([
    { queuePending: true, expected: true },
    { queuePending: false, expected: false },
    { queuePending: 2, expected: true },
    { queuePending: 0, expected: false },
  ])("normalizes queuePending value $queuePending", ({ queuePending, expected }) => {
    const result = invitationStatusSchema.parse({
      counts,
      queuePending,
      estimatedDailyCapacity: 300,
    });

    expect(result.queuePending).toBe(expected);
    expect(typeof result.queuePending).toBe("boolean");
    expect(result.counts).toEqual(counts);
    expect(result.estimatedDailyCapacity).toBe(300);
  });
});

describe("uploadSignatureSchema", () => {
  const signedResponse = {
    cloudName: "demo",
    apiKey: "test-key",
    timestamp: 100,
    signature: "test-signature",
    publicId: "draft/logo",
    assetFolder: "voting-app/draft",
    overwrite: true,
    tags: "account_type,station_id",
    allowedFormats: "jpg,png,webp",
    maxBytes: 2 * 1024 * 1024,
    constraints: { maxBytes: 2 * 1024 * 1024 },
  };

  it.each([
    ["candidate_photo", "candidate_photo_signed"],
    ["host_branding", "host_branding_signed"],
  ] as const)(
    "validates the documented %s signing response",
    (kind, uploadPreset) => {
      expect(
        uploadSignatureSchema.parse({
          ...signedResponse,
          kind,
          uploadPreset,
        }),
      ).toMatchObject({
        kind,
        uploadPreset,
        overwrite: true,
        constraints: { maxBytes: 2 * 1024 * 1024 },
      });
    },
  );

  it("rejects a response with the previous numeric overwrite shape", () => {
    expect(() =>
      uploadSignatureSchema.parse({
        ...signedResponse,
        kind: "candidate_photo",
        uploadPreset: "candidate_photo_signed",
        overwrite: 1,
      }),
    ).toThrow();
  });

  it("accepts the exact documented response field types", () => {
    const parsed = uploadSignatureSchema.parse({
      ...signedResponse,
      kind: "host_branding",
      uploadPreset: "host_branding_signed",
    });
    expect(parsed.constraints.maxBytes).toBe(parsed.maxBytes);
    expect(parsed.overwrite).toBe(true);
    expect(parsed.timestamp).toBe(100);
  });
});

describe("rosterResponseSchema", () => {
  it.each([
    {
      name: "empty",
      payload: {
        members: [],
        counts: { total: 0, notSent: 0, queued: 0, sent: 0, failed: 0, voted: 0 },
        total: 0,
        page: 1,
        pageSize: 50,
      },
    },
    {
      name: "single page",
      payload: {
        members: [
          {
            id: "member-1",
            firstName: "Mary",
            lastName: "Phiri",
            email: "mary@example.com",
            dispatchStatus: "NOT_SENT",
            hasVoted: false,
          },
        ],
        counts: { total: 1, notSent: 1, queued: 0, sent: 0, failed: 0, voted: 0 },
        total: 1,
        page: 1,
        pageSize: 50,
      },
    },
    {
      name: "multi page",
      payload: {
        members: [],
        counts: { total: 125, notSent: 120, queued: 2, sent: 3, failed: 0, voted: 5 },
        total: 125,
        page: 3,
        pageSize: 50,
      },
    },
  ])("accepts documented $name pagination shape", ({ payload }) => {
    expect(rosterResponseSchema.parse(payload)).toMatchObject(payload);
  });

  it("accepts filtered roster totals and voted counts", () => {
    const parsed = rosterResponseSchema.parse({
      members: [],
      counts: { total: 4, notSent: 1, queued: 1, sent: 1, failed: 1, voted: 2 },
      total: 4,
      page: 1,
      pageSize: 25,
    });

    expect(parsed.total).toBe(4);
    expect(parsed.page).toBe(1);
    expect(parsed.pageSize).toBe(25);
    expect(parsed.counts.voted).toBe(2);
  });
});

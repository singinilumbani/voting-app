import { describe, expect, it } from "vitest";
import {
  analyticsSnapshotSchema,
  invitationStatusSchema,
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
  it("preserves every signed Cloudinary upload parameter", () => {
    expect(
      uploadSignatureSchema.parse({
        cloudName: "demo",
        apiKey: "test-key",
        timestamp: 100,
        signature: "test-signature",
        publicId: "draft/logo",
        assetFolder: "voting-app/draft",
        uploadPreset: "host_branding_signed",
        overwrite: true,
        tags: "account_type,station_id",
        allowedFormats: "jpg,png,webp",
        maxBytes: 2 * 1024 * 1024,
      }),
    ).toMatchObject({
      publicId: "draft/logo",
      assetFolder: "voting-app/draft",
      uploadPreset: "host_branding_signed",
      overwrite: true,
      tags: "account_type,station_id",
      allowedFormats: "jpg,png,webp",
    });
  });
});

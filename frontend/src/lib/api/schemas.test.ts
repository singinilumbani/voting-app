import { describe, expect, it } from "vitest";
import { invitationStatusSchema } from "./schemas";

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

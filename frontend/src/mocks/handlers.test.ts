import { describe, expect, it } from "vitest";
import { stationsApi } from "@/lib/api/stations";

describe("mock Cloudinary signing handler", () => {
  it.each([
    ["candidate_photo", "candidate_photo_signed"],
    ["host_branding", "host_branding_signed"],
  ] as const)("returns the documented %s signing shape", async (kind, preset) => {
    const { station } = await stationsApi.create({
      name: `Cloudinary mock ${kind}`,
      mode: "CLOSED_VOTE",
      allowAbstain: false,
    });
    const signature = await stationsApi.signUpload(station.id ?? "", {
      kind,
      candidateUuid: "candidate-test",
      draftSessionId: "draft-test",
    });

    expect(signature).toMatchObject({
      kind,
      cloudName: "demo",
      uploadPreset: preset,
      overwrite: true,
      tags: "account_type,station_id",
      allowedFormats: "jpg,png,webp",
      maxBytes: 2 * 1024 * 1024,
      constraints: { maxBytes: 2 * 1024 * 1024 },
    });
  });
});

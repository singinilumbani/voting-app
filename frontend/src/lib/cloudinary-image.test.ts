import { afterEach, describe, expect, it, vi } from "vitest";
import { cloudinaryImageUrl } from "./cloudinary-image";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("cloudinaryImageUrl", () => {
  it("builds named-transformation URLs from the public ID", () => {
    vi.stubEnv("NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME", "demo");

    expect(
      cloudinaryImageUrl(
        "dev/staging/host-1/draft-1/candidate-1",
        "ballot_card_thumb",
      ),
    ).toBe(
      "https://res.cloudinary.com/demo/image/upload/ballot_card_thumb/dev/staging/host-1/draft-1/candidate-1",
    );
  });

  it("supports the placeholder named transformation", () => {
    vi.stubEnv("NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME", "demo");

    expect(
      cloudinaryImageUrl(
        "dev/elections/host-1/station-1/candidates/candidate-1",
        "ballot_card_placeholder",
      ),
    ).toBe(
      "https://res.cloudinary.com/demo/image/upload/ballot_card_placeholder/dev/elections/host-1/station-1/candidates/candidate-1",
    );
  });
});

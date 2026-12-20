import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  cloudinaryImageUrl,
  withCloudinaryCandidateTransform,
} from "./cloudinary-image";

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME", "demo");
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("cloudinaryImageUrl", () => {
  it("builds an allowlisted named-transformation URL with the t_ prefix", () => {
    expect(
      cloudinaryImageUrl(
        "dev/staging/host-1/draft-1/candidate-1",
        "ballot_card_thumb",
      ),
    ).toBe(
      "https://res.cloudinary.com/demo/image/upload/t_ballot_card_thumb/dev/staging/host-1/draft-1/candidate-1",
    );
  });

  it("supports the placeholder named transformation", () => {
    expect(
      cloudinaryImageUrl(
        "dev/elections/host-1/station-1/candidates/candidate-1",
        "ballot_card_placeholder",
      ),
    ).toBe(
      "https://res.cloudinary.com/demo/image/upload/t_ballot_card_placeholder/dev/elections/host-1/station-1/candidates/candidate-1",
    );
  });

  it("never emits a bare transformation name, double slash, or trailing slash", () => {
    const url = cloudinaryImageUrl(
      "/dev//elections/host-1/station-1/candidates/candidate-1/",
      "ballot_card_thumb",
    );

    expect(url).not.toMatch(/\/upload\/ballot_card_/);
    expect(url).not.toMatch(/\/upload\/\/+/);
    expect(url).not.toMatch(/\/t_[^/]+\/$/);
    expect(url.endsWith("/")).toBe(false);
    expect(url).toBe(
      "https://res.cloudinary.com/demo/image/upload/t_ballot_card_thumb/dev/elections/host-1/station-1/candidates/candidate-1",
    );
  });

  it("keeps folder slashes in the public ID without encoding them to %2F", () => {
    expect(
      cloudinaryImageUrl(
        "dev/staging/host-1/draft-1/candidate-1",
        "ballot_card_thumb",
      ),
    ).toContain(
      "/t_ballot_card_thumb/dev/staging/host-1/draft-1/candidate-1",
    );
    expect(
      cloudinaryImageUrl(
        "dev/staging/host-1/draft-1/candidate-1",
        "ballot_card_thumb",
      ),
    ).not.toContain("%2F");
  });

  it("encodes unsafe characters inside public ID segments", () => {
    expect(
      cloudinaryImageUrl("dev/host 1/candidate#1", "ballot_card_thumb"),
    ).toBe(
      "https://res.cloudinary.com/demo/image/upload/t_ballot_card_thumb/dev/host%201/candidate%231",
    );
  });

  it("adds an optional version segment when one is supplied", () => {
    expect(
      cloudinaryImageUrl(
        "dev/elections/host-1/station-1/candidates/candidate-1",
        "ballot_card_thumb",
        { version: 1767225600 },
      ),
    ).toBe(
      "https://res.cloudinary.com/demo/image/upload/t_ballot_card_thumb/v1767225600/dev/elections/host-1/station-1/candidates/candidate-1",
    );
  });

  it("ignores an invalid version instead of emitting an empty segment", () => {
    const url = cloudinaryImageUrl("dev/elections/candidate-1", "ballot_card_thumb", {
      version: "not-a-version",
    });
    expect(url).toBe(
      "https://res.cloudinary.com/demo/image/upload/t_ballot_card_thumb/dev/elections/candidate-1",
    );
    expect(url).not.toContain("//v");
  });

  it("returns an empty string for empty, null, or undefined public IDs", () => {
    expect(cloudinaryImageUrl("", "ballot_card_thumb")).toBe("");
    expect(cloudinaryImageUrl("   ", "ballot_card_thumb")).toBe("");
    expect(cloudinaryImageUrl(null, "ballot_card_thumb")).toBe("");
    expect(cloudinaryImageUrl(undefined, "ballot_card_thumb")).toBe("");
  });

  it("returns an empty string when the cloud name is not configured", () => {
    vi.stubEnv("NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME", "");
    expect(cloudinaryImageUrl("dev/elections/candidate-1", "ballot_card_thumb")).toBe(
      "",
    );
  });

  it("rebuilds a full Cloudinary URL with the requested named transformation", () => {
    expect(
      cloudinaryImageUrl(
        "https://res.cloudinary.com/demo/image/upload/t_ballot_card_thumb/v123/dev/elections/host-1/station-1/candidates/candidate-1",
        "ballot_card_placeholder",
      ),
    ).toBe(
      "https://res.cloudinary.com/demo/image/upload/t_ballot_card_placeholder/dev/elections/host-1/station-1/candidates/candidate-1",
    );
  });

  it("re-applies an explicit version when rebuilding a full Cloudinary URL", () => {
    expect(
      cloudinaryImageUrl(
        "https://res.cloudinary.com/demo/image/upload/v123/dev/elections/candidate-1",
        "ballot_card_thumb",
        { version: "v456" },
      ),
    ).toBe(
      "https://res.cloudinary.com/demo/image/upload/t_ballot_card_thumb/v456/dev/elections/candidate-1",
    );
  });

  it("returns an empty string for non-Cloudinary absolute URLs", () => {
    expect(
      cloudinaryImageUrl(
        "https://example.test/image/upload/candidate.jpg",
        "ballot_card_thumb",
      ),
    ).toBe("");
  });

  it("routes group logo public IDs through the allowlisted thumb transformation", () => {
    const url = cloudinaryImageUrl(
      "dev/elections/host-1/station-1/branding/logo",
      "ballot_card_thumb",
    );
    expect(url).toBe(
      "https://res.cloudinary.com/demo/image/upload/t_ballot_card_thumb/dev/elections/host-1/station-1/branding/logo",
    );
    expect(url).toContain("/image/upload/t_ballot_card_thumb/");
  });
});

describe("withCloudinaryCandidateTransform", () => {
  it("delegates to the thumb named transformation", () => {
    expect(
      withCloudinaryCandidateTransform(
        "dev/elections/host-1/station-1/candidates/candidate-1",
        320,
      ),
    ).toBe(
      "https://res.cloudinary.com/demo/image/upload/t_ballot_card_thumb/dev/elections/host-1/station-1/candidates/candidate-1",
    );
  });
});

import { describe, expect, it } from "vitest";
import { candidateImagePublicId } from "./candidate-image";

describe("candidateImagePublicId", () => {
  it("uses only Cloudinary public ID fields and ignores legacy URLs", () => {
    expect(
      candidateImagePublicId({
        cloudinary_public_id: "dev/elections/station/candidate",
        imageUrl: "https://res.cloudinary.com/demo/image/upload/photo.jpg",
      }),
    ).toBe("dev/elections/station/candidate");
    expect(
      candidateImagePublicId({
        imageUrl: "https://res.cloudinary.com/demo/image/upload/photo.jpg",
        picture: "https://example.test/photo.jpg",
      }),
    ).toBeNull();
  });
});

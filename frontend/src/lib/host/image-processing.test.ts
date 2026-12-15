import { afterEach, describe, expect, it, vi } from "vitest";
import {
  MAX_ORIGINAL_IMAGE_BYTES,
  prepareSquareImage,
} from "./image-processing";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("prepareSquareImage", () => {
  it("rejects originals above 15 MB", async () => {
    const file = new File(
      [new Uint8Array(MAX_ORIGINAL_IMAGE_BYTES + 1)],
      "too-large.png",
      { type: "image/png" },
    );

    await expect(prepareSquareImage(file, 2 * 1024 * 1024)).rejects.toThrow(
      "station.image.tooLarge",
    );
  });

  it("resizes and compresses to the provided byte limit", async () => {
    vi.stubGlobal("createImageBitmap", vi.fn(async () => ({
      width: 1600,
      height: 1200,
      close: vi.fn(),
    })));

    const canvas = {
      width: 0,
      height: 0,
      getContext: vi.fn(),
      toBlob: vi.fn(
        (
          callback: (blob: Blob | null) => void,
          type: string,
          quality: number,
        ) => {
          void type;
          void quality;
          callback(new Blob([new Uint8Array(100)], { type: "image/webp" }));
        },
      ),
    };
    vi.spyOn(document, "createElement").mockReturnValue(
      canvas as unknown as HTMLCanvasElement,
    );
    Object.defineProperty(canvas, "getContext", {
      value: () => ({ drawImage: vi.fn() }),
    });

    const file = new File(["image"], "candidate.png", { type: "image/png" });
    const result = await prepareSquareImage(file, 1024);

    expect(result.size).toBeLessThanOrEqual(1024);
    expect(canvas.width).toBe(800);
    expect(canvas.height).toBe(800);
  });
});

import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { stationsApi } from "@/lib/api/stations";
import { prepareSquareImage } from "@/lib/host/image-processing";
import { ImageUploader } from "./ImageUploader";

vi.mock("@/lib/host/image-processing", () => ({
  prepareSquareImage: vi.fn(
    async () => new Blob(["image"], { type: "image/jpeg" }),
  ),
}));

let uploadStatuses: number[] = [];
let sentBodies: FormData[] = [];
let networkError = false;

class MockXhr extends EventTarget {
  readonly upload = new EventTarget();
  status = 200;
  responseText = "";

  open() {}

  send(body?: Document | XMLHttpRequestBodyInit | null) {
    if (body instanceof FormData) sentBodies.push(body);
    if (networkError) {
      queueMicrotask(() => this.dispatchEvent(new Event("error")));
      return;
    }
    this.status = uploadStatuses.shift() ?? 200;
    this.responseText =
      this.status >= 200 && this.status < 300
        ? JSON.stringify({
            public_id: "dev/staging/host-1/draft-1/candidate-1",
          })
        : JSON.stringify({ error: { message: "Upload preset not found" } });
    queueMicrotask(() => this.dispatchEvent(new Event("load")));
  }
}

function renderUploader(
  onImageUrlChange = vi.fn(),
  options: { kind?: "candidate_photo" | "host_branding"; fileLabel?: string } = {},
) {
  return render(
    <ImageUploader
      stationId="station-1"
      kind={options.kind ?? "candidate_photo"}
      candidateUuid="candidate-1"
      draftSessionId="draft-1"
      publicId={null}
      onStagingPublicIdChange={onImageUrlChange}
      onUploadStateChange={vi.fn()}
      fileLabel={options.fileLabel ?? "Choose candidate image"}
      previewLabel="Square crop preview"
      removeLabel="Remove image"
      failureTitle="Image upload failed"
      failureDescription="The image could not be uploaded. Try again."
      fileTooLarge="This image file is too large. Choose a smaller image and try again."
      retryLabel="Retry Upload"
      closeLabel="Close"
      uploadingLabel="Uploading image"
      translateError={(key) => key}
    />,
  );
}

beforeEach(() => {
  uploadStatuses = [];
  sentBodies = [];
  networkError = false;
  vi.stubEnv("NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME", "demo");
  vi.mocked(prepareSquareImage).mockResolvedValue(
    new Blob(["image"], { type: "image/jpeg" }),
  );
  vi.spyOn(stationsApi, "signUpload").mockResolvedValue({
    cloudName: "demo",
    apiKey: "test-key",
    timestamp: 100,
    signature: "signature",
    publicId: "dev/staging/host-1/draft-1/candidate-1",
    assetFolder: "voting-app/dev/staging/host-1/draft-1",
    uploadPreset: "candidate_photo_signed",
    overwrite: true,
    tags: "account_type,station_id",
    allowedFormats: "jpg,png,webp",
    maxBytes: 1024,
  });
  vi.stubGlobal("XMLHttpRequest", MockXhr);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("ImageUploader", () => {
  it("requests a signature and uploads the resized image to Cloudinary", async () => {
    const onImageUrlChange = vi.fn();
    renderUploader(onImageUrlChange);
    fireEvent.change(screen.getByLabelText("Choose candidate image"), {
      target: {
        files: [new File(["raw"], "candidate.png", { type: "image/png" })],
      },
    });

    await waitFor(() =>
      expect(onImageUrlChange).toHaveBeenCalledWith(
        "dev/staging/host-1/draft-1/candidate-1",
      ),
    );
    expect(stationsApi.signUpload).toHaveBeenCalledWith("station-1", {
      kind: "candidate_photo",
      candidateUuid: "candidate-1",
      draftSessionId: "draft-1",
    });
    expect(prepareSquareImage).toHaveBeenCalledWith(
      expect.any(File),
      1024,
    );
    const formData = sentBodies[0];
    expect(formData).toBeInstanceOf(FormData);
    expect(Array.from(formData?.keys() ?? []).sort()).toEqual(
      [
        "allowed_formats",
        "api_key",
        "asset_folder",
        "file",
        "overwrite",
        "public_id",
        "signature",
        "tags",
        "timestamp",
        "upload_preset",
      ].sort(),
    );
    expect(formData?.get("public_id")).toBe(
      "dev/staging/host-1/draft-1/candidate-1",
    );
    expect(formData?.get("asset_folder")).toBe(
      "voting-app/dev/staging/host-1/draft-1",
    );
    expect(formData?.get("upload_preset")).toBe("candidate_photo_signed");
    expect(formData?.get("overwrite")).toBe("true");
    expect(formData?.get("tags")).toBe("account_type,station_id");
    expect(formData?.get("allowed_formats")).toBe("jpg,png,webp");
    expect(formData?.get("timestamp")).toBe("100");
    expect(formData?.get("api_key")).toBe("test-key");
    expect(formData?.get("signature")).toBe("signature");
  });

  it("shows an upload alert and retries after a Cloudinary failure", async () => {
    vi.stubEnv("NODE_ENV", "development");
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    uploadStatuses = [400, 200];
    const onImageUrlChange = vi.fn();
    renderUploader(onImageUrlChange);
    fireEvent.change(screen.getByLabelText("Choose candidate image"), {
      target: {
        files: [new File(["raw"], "candidate.png", { type: "image/png" })],
      },
    });
    const alert = await screen.findByRole("dialog", {
      name: "Image upload failed",
    });
    expect(alert).toHaveTextContent(
      "The image could not be uploaded. Try again.",
    );
    expect(consoleError).toHaveBeenCalledWith("[cloudinary-upload-failed]", {
      stage: "cloudinary_response",
      httpStatus: 400,
      message: "Upload preset not found",
    });
    expect(JSON.stringify(consoleError.mock.calls)).not.toContain("test-key");
    expect(JSON.stringify(consoleError.mock.calls)).not.toContain("signature");
    fireEvent.click(screen.getByRole("button", { name: "Retry Upload" }));

    await waitFor(() =>
      expect(onImageUrlChange).toHaveBeenCalledWith(
        "dev/staging/host-1/draft-1/candidate-1",
      ),
    );
  });

  it("logs network failures as a sanitized network stage", async () => {
    vi.stubEnv("NODE_ENV", "development");
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    networkError = true;
    renderUploader();

    fireEvent.change(screen.getByLabelText("Choose candidate image"), {
      target: {
        files: [new File(["raw"], "candidate.png", { type: "image/png" })],
      },
    });

    await screen.findByRole("dialog", { name: "Image upload failed" });
    expect(consoleError).toHaveBeenCalledWith("[cloudinary-upload-failed]", {
      stage: "network",
      httpStatus: null,
      message: "network_error",
    });
    expect(JSON.stringify(consoleError.mock.calls)).not.toContain("test-key");
    expect(JSON.stringify(consoleError.mock.calls)).not.toContain("signature");
  });

  it("associates the group logo file input with its accessible label", () => {
    renderUploader(vi.fn(), {
      kind: "host_branding",
      fileLabel: "Choose group logo",
    });

    const input = screen.getByLabelText("Choose group logo");
    const label = input.closest("label");
    expect(label).toHaveAttribute("for", input.getAttribute("id"));
    expect(input).toHaveAttribute("aria-label", "Choose group logo");
  });

  it("shows the file-too-large alert and opens the file picker to retry", async () => {
    vi.mocked(prepareSquareImage).mockRejectedValueOnce(
      new Error("station.image.tooLarge"),
    );
    renderUploader();
    fireEvent.change(screen.getByLabelText("Choose candidate image"), {
      target: {
        files: [new File(["raw"], "large.png", { type: "image/png" })],
      },
    });

    const alert = await screen.findByRole("dialog", {
      name: "Image upload failed",
    });
    expect(alert).toHaveTextContent(
      "This image file is too large. Choose a smaller image and try again.",
    );
    expect(stationsApi.signUpload).toHaveBeenCalled();
  });
});

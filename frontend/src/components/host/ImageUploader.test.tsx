import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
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
let openedUrl: string | undefined;
let cloudinaryErrorMessage = "Upload preset not found";
let signCloudName: string | undefined = "demo";

class MockXhr extends EventTarget {
  readonly upload = new EventTarget();
  status = 200;
  responseText = "";

  open(_method: string, url: string) {
    openedUrl = url;
  }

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
        : JSON.stringify({ error: { message: cloudinaryErrorMessage } });
    queueMicrotask(() => this.dispatchEvent(new Event("load")));
  }
}

function renderUploader(
  onImageUrlChange = vi.fn(),
  options: {
    kind?: "candidate_photo" | "host_branding";
    fileLabel?: string;
    publicId?: string | null;
  } = {},
) {
  return render(
    <ImageUploader
      stationId="station-1"
      kind={options.kind ?? "candidate_photo"}
      candidateUuid="candidate-1"
      draftSessionId="draft-1"
      publicId={options.publicId ?? null}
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
  openedUrl = undefined;
  cloudinaryErrorMessage = "Upload preset not found";
  signCloudName = "demo";
  vi.stubEnv("NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME", "demo");
  vi.mocked(prepareSquareImage).mockResolvedValue(
    new Blob(["image"], { type: "image/jpeg" }),
  );
  vi.spyOn(stationsApi, "signUpload").mockImplementation(
    async (_stationId, input) => ({
      kind: input.kind,
      cloudName: signCloudName,
      apiKey: "test-api-key-secret",
      timestamp: 100,
      signature: "test-upload-signature-secret",
      publicId: "dev/staging/host-1/draft-1/candidate-1",
      assetFolder: "voting-app/dev/staging/host-1/draft-1/",
      uploadPreset:
        input.kind === "host_branding"
          ? "host_branding_signed"
          : "candidate_photo_signed",
      overwrite: true,
      tags: "account_type,station_id",
      allowedFormats: "jpg,png,webp",
      maxBytes: 1024,
      constraints: { maxBytes: 1024 },
    }),
  );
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
    expect(openedUrl).toBe(
      "https://api.cloudinary.com/v1_1/demo/image/upload",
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
      "voting-app/dev/staging/host-1/draft-1/",
    );
    expect(formData?.get("upload_preset")).toBe("candidate_photo_signed");
    expect(formData?.get("overwrite")).toBe("true");
    expect(formData?.get("tags")).toBe("account_type,station_id");
    expect(formData?.get("allowed_formats")).toBe("jpg,png,webp");
    expect(formData?.get("timestamp")).toBe("100");
    expect(formData?.get("api_key")).toBe("test-api-key-secret");
    expect(formData?.get("signature")).toBe("test-upload-signature-secret");
    expect(formData?.get("file")).toBeInstanceOf(File);
  });

  it("shows an upload alert and retries after a Cloudinary failure", async () => {
    vi.stubEnv("NODE_ENV", "development");
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    uploadStatuses = [400, 200];
    cloudinaryErrorMessage =
      "Invalid test-upload-signature-secret for test-api-key-secret";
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
      message: "Invalid [redacted] for [redacted]",
    });
    expect(JSON.stringify(consoleError.mock.calls)).not.toContain(
      "test-api-key-secret",
    );
    expect(JSON.stringify(consoleError.mock.calls)).not.toContain(
      "test-upload-signature-secret",
    );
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
    expect(JSON.stringify(consoleError.mock.calls)).not.toContain(
      "test-api-key-secret",
    );
    expect(JSON.stringify(consoleError.mock.calls)).not.toContain(
      "test-upload-signature-secret",
    );
  });

  it("logs only Zod paths and codes when the sign response schema fails", async () => {
    vi.stubEnv("NODE_ENV", "development");
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    const schemaResult = z
      .object({ signature: z.string().min(1) })
      .safeParse({ signature: "" });
    if (schemaResult.success) throw new Error("Expected test schema to fail.");
    vi.spyOn(stationsApi, "signUpload").mockRejectedValue(schemaResult.error);
    renderUploader();
    fireEvent.change(screen.getByLabelText("Choose candidate image"), {
      target: {
        files: [new File(["raw"], "candidate.png", { type: "image/png" })],
      },
    });

    await screen.findByRole("dialog", { name: "Image upload failed" });
    expect(consoleError).toHaveBeenCalledWith("[cloudinary-upload-failed]", {
      stage: "sign",
      httpStatus: null,
      message: "schema_validation_failed:signature:too_small",
    });
    expect(JSON.stringify(consoleError.mock.calls)).not.toContain(
      "test-api-key-secret",
    );
    expect(JSON.stringify(consoleError.mock.calls)).not.toContain(
      "test-upload-signature-secret",
    );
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

  it.each([
    ["candidate photo", "candidate_photo", "Choose candidate image"],
    ["group logo", "host_branding", "Choose group logo"],
  ] as const)(
    "renders a visible upload button with an upload icon for the %s",
    (_usage, kind, fileLabel) => {
      renderUploader(vi.fn(), { kind, fileLabel });
      const button = screen.getByRole("button", { name: fileLabel });
      expect(button).toHaveAttribute("type", "button");
      expect(button).toHaveClass("ui-upload-trigger");
      const icon = button.querySelector(".material-symbols-outlined");
      expect(icon).toHaveTextContent("upload");
      expect(icon).toHaveAttribute("aria-hidden", "true");

      const input = screen.getByLabelText(fileLabel);
      const openPicker = vi.spyOn(input as HTMLInputElement, "click");
      fireEvent.click(button);
      expect(openPicker).toHaveBeenCalledTimes(1);
    },
  );

  it("keeps Remove as a distinct accessible action when an image is present", () => {
    renderUploader(vi.fn(), { publicId: "dev/staging/host-1/logo" });

    expect(
      screen.getByRole("button", { name: "Choose candidate image" }),
    ).toHaveClass("ui-upload-trigger");
    expect(
      screen.getByRole("button", { name: "Remove image" }),
    ).toHaveClass("ui-button--outlined");
  });

  it("requests and serializes the branding signing response preset", async () => {
    renderUploader(vi.fn(), {
      kind: "host_branding",
      fileLabel: "Choose group logo",
    });
    fireEvent.change(screen.getByLabelText("Choose group logo"), {
      target: {
        files: [new File(["raw"], "logo.png", { type: "image/png" })],
      },
    });

    await waitFor(() => expect(sentBodies).toHaveLength(1));
    expect(stationsApi.signUpload).toHaveBeenCalledWith("station-1", {
      kind: "host_branding",
      candidateUuid: "candidate-1",
      draftSessionId: "draft-1",
    });
    expect(sentBodies[0]?.get("upload_preset")).toBe("host_branding_signed");
  });

  it("uses only the public cloud-name fallback when the sign response omits it", async () => {
    signCloudName = undefined;
    renderUploader();
    fireEvent.change(screen.getByLabelText("Choose candidate image"), {
      target: {
        files: [new File(["raw"], "candidate.png", { type: "image/png" })],
      },
    });

    await waitFor(() => expect(sentBodies).toHaveLength(1));
    expect(openedUrl).toBe(
      "https://api.cloudinary.com/v1_1/demo/image/upload",
    );
    expect(sentBodies[0]?.get("api_key")).toBe("test-api-key-secret");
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

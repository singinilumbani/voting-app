"use client";

import Image from "next/image";
import { useRef, useState, type ChangeEvent } from "react";
import { z } from "zod";
import { Icon } from "@/components/ui/Icon";
import { M3Button } from "@/components/ui/primitives";
import { M3ModalDialog } from "@/components/ui/dialogs";
import { stationsApi } from "@/lib/api/stations";
import { ApiError } from "@/lib/api/client";
import { prepareSquareImage } from "@/lib/host/image-processing";
import { cloudinaryImageUrl } from "@/lib/cloudinary-image";
import { getPublicEnv } from "@/lib/env";

const cloudinaryResponseSchema = z.object({
  public_id: z.string().min(1),
});
const cloudinaryErrorSchema = z.object({
  error: z.object({ message: z.string().optional() }).optional(),
});

export type ImageUploaderProps = Readonly<{
  stationId: string;
  kind: "candidate_photo" | "host_branding";
  candidateUuid?: string;
  draftSessionId: string;
  publicId?: string | null;
  onStagingPublicIdChange: (publicId: string | null) => void;
  onUploadStateChange: (uploading: boolean) => void;
  fileLabel: string;
  previewLabel: string;
  removeLabel: string;
  failureTitle: string;
  failureDescription: string;
  fileTooLarge: string;
  retryLabel: string;
  closeLabel: string;
  uploadingLabel: string;
  translateError: (key: string) => string;
}>;

type CloudinarySignature = Awaited<ReturnType<typeof stationsApi.signUpload>>;

function logCloudinaryFailure(
  stage: "sign" | "network" | "cloudinary_response" | "missing_field",
  httpStatus: number | null,
  message: string,
  sensitiveValues: readonly string[] = [],
): void {
  if (process.env.NODE_ENV !== "production") {
    const safeMessage = sensitiveValues.reduce(
      (value, secret) => (secret ? value.split(secret).join("[redacted]") : value),
      message,
    );
    console.error("[cloudinary-upload-failed]", {
      stage,
      httpStatus,
      message: safeMessage.slice(0, 500),
    });
  }
}

function logSignFailure(error: unknown): void {
  if (error instanceof z.ZodError) {
    const diagnostics = error.issues
      .map((issue) => `${issue.path.join(".") || "(root)"}:${issue.code}`)
      .join(",");
    logCloudinaryFailure(
      "sign",
      null,
      `schema_validation_failed:${diagnostics}`,
    );
    return;
  }
  logCloudinaryFailure(
    "sign",
    error instanceof ApiError ? error.status : null,
    error instanceof ApiError ? error.key : "sign_failed",
  );
}

async function requestUploadSignature(
  stationId: string,
  input: Parameters<typeof stationsApi.signUpload>[1],
): Promise<CloudinarySignature> {
  try {
    return await stationsApi.signUpload(stationId, input);
  } catch (error) {
    logSignFailure(error);
    throw error;
  }
}

function uploadToCloudinary(
  signature: CloudinarySignature,
  blob: Blob,
  onProgress: (progress: number) => void,
): Promise<string> {
  return new Promise((resolve, reject) => {
    let cloudName = signature.cloudName;
    if (!cloudName) {
      try {
        cloudName = getPublicEnv().NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME;
      } catch {
        cloudName = undefined;
      }
    }
    if (!cloudName) {
      logCloudinaryFailure("missing_field", null, "cloud_name");
      reject(new Error("station.image.uploadFailed"));
      return;
    }
    if (
      !signature.apiKey ||
      !signature.signature ||
      !signature.publicId ||
      !signature.assetFolder ||
      !signature.uploadPreset ||
      !signature.allowedFormats ||
      !signature.tags ||
      signature.timestamp === undefined
    ) {
      logCloudinaryFailure("missing_field", null, "signed_parameter");
      reject(new Error("station.image.uploadFailed"));
      return;
    }
    const request = new XMLHttpRequest();
    request.timeout = 30_000;
    request.open(
      "POST",
      `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/upload`,
    );
    request.upload.addEventListener("progress", (event) => {
      if (event.lengthComputable) {
        onProgress(Math.round((event.loaded / event.total) * 100));
      }
    });
    request.addEventListener("load", () => {
      if (request.status < 200 || request.status >= 300) {
        let message = "cloudinary_http_error";
        try {
          const parsed = cloudinaryErrorSchema.safeParse(
            JSON.parse(request.responseText) as unknown,
          );
          message =
            parsed.success && parsed.data.error?.message
              ? parsed.data.error.message
              : "cloudinary_http_error";
        } catch {
          message = "invalid_json";
        }
        logCloudinaryFailure(
          "cloudinary_response",
          request.status,
          message,
          [signature.apiKey, signature.signature],
        );
        reject(new Error("station.image.uploadFailed"));
        return;
      }
      let payload: unknown;
      try {
        payload = JSON.parse(request.responseText);
      } catch {
        logCloudinaryFailure(
          "cloudinary_response",
          request.status,
          "invalid_json",
        );
        reject(new Error("station.image.uploadFailed"));
        return;
      }
      const parsed = cloudinaryResponseSchema.safeParse(payload);
      if (!parsed.success) {
        logCloudinaryFailure(
          "cloudinary_response",
          request.status,
          "missing_public_id",
        );
        reject(new Error("station.image.uploadFailed"));
        return;
      }
      resolve(parsed.data.public_id);
    });
    request.addEventListener("error", () => {
      logCloudinaryFailure("network", null, "network_error");
      reject(new Error("station.image.uploadFailed"));
    });
    request.addEventListener("timeout", () => {
      logCloudinaryFailure("network", null, "timeout");
      reject(new Error("station.image.uploadFailed"));
    });

    const body = new FormData();
    body.append("file", blob, "candidate.jpg");
    body.append("api_key", signature.apiKey);
    body.append("timestamp", String(signature.timestamp));
    body.append("signature", signature.signature);
    body.append("public_id", signature.publicId);
    body.append("asset_folder", signature.assetFolder);
    body.append("upload_preset", signature.uploadPreset);
    body.append("overwrite", String(signature.overwrite));
    body.append("tags", signature.tags);
    body.append("allowed_formats", signature.allowedFormats);
    request.send(body);
  });
}

export function ImageUploader({
  stationId,
  kind,
  candidateUuid,
  draftSessionId,
  publicId,
  onStagingPublicIdChange,
  onUploadStateChange,
  fileLabel,
  previewLabel,
  removeLabel,
  failureTitle,
  failureDescription,
  fileTooLarge,
  retryLabel,
  closeLabel,
  uploadingLabel,
  translateError,
}: ImageUploaderProps) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [preparedBlob, setPreparedBlob] = useState<Blob | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const preview = publicId
    ? cloudinaryImageUrl(publicId, "ballot_card_thumb")
    : null;
  const fileInputId = `image-upload-${stationId}-${kind}-${candidateUuid ?? draftSessionId}`;

  async function uploadPrepared(
    blob: Blob,
    signature: CloudinarySignature,
  ): Promise<void> {
    const maxBytes = signature.constraints.maxBytes;
    const resized = blob.size > maxBytes
      ? await prepareSquareImage(
          new File([blob], "candidate.jpg", { type: blob.type }),
          maxBytes,
        )
      : blob;
    const stagingPublicId = await uploadToCloudinary(
      signature,
      resized,
      setProgress,
    );
    onStagingPublicIdChange(stagingPublicId);
    setPreparedBlob(null);
  }

  async function uploadBlob(blob: Blob) {
    setBusy(true);
    onUploadStateChange(true);
    setFailure(null);
    setProgress(0);
    try {
      const signature = await requestUploadSignature(stationId, {
        kind,
        ...(candidateUuid ? { candidateUuid } : {}),
        draftSessionId,
      });
      const maxBytes = signature.constraints.maxBytes;
      const resized =
        blob.size > maxBytes
          ? await prepareSquareImage(
              new File([blob], "candidate.jpg", { type: blob.type }),
              maxBytes,
            )
          : blob;
      await uploadPrepared(resized, signature);
    } catch (error) {
      setFailure(
        error instanceof ApiError
          ? error.key
          : error instanceof Error && error.message === "station.image.tooLarge"
            ? "station.image.too_large"
            : "station.image.upload_failed",
      );
    } finally {
      setBusy(false);
      onUploadStateChange(false);
    }
  }

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    if (!file) return;
    event.currentTarget.value = "";
    setFailure(null);
    setPreparedBlob(null);
    setBusy(true);
    setProgress(0);
    onUploadStateChange(true);
    try {
      const signature = await requestUploadSignature(stationId, {
        kind,
        ...(candidateUuid ? { candidateUuid } : {}),
        draftSessionId,
      });
      const maxBytes = signature.constraints.maxBytes;
      const blob = await prepareSquareImage(file, maxBytes);
      setPreparedBlob(blob);
      await uploadPrepared(blob, signature);
    } catch (error) {
      setFailure(
        error instanceof ApiError
          ? error.key
          : error instanceof Error &&
              error.message === "station.image.tooLarge"
            ? "station.image.too_large"
            : "station.image.processing_failed",
      );
    } finally {
      setBusy(false);
      onUploadStateChange(false);
    }
  }

  async function retryUpload() {
    if (preparedBlob) {
      await uploadBlob(preparedBlob);
      return;
    }
    fileInput.current?.click();
  }

  return (
    <div className="station-image-uploader">
      {preview && (
        <Image
          src={preview}
          alt={previewLabel}
          width={160}
          height={160}
          unoptimized
          className="station-image-preview"
        />
      )}
      <M3Button
        type="button"
        className="station-image-uploader__trigger ui-upload-trigger"
        leadingIcon={<Icon name="upload" />}
        loading={busy}
        disabled={busy}
        onClick={() => fileInput.current?.click()}
      >
        {fileLabel}
      </M3Button>
      <label
        className="station-image-uploader__file-control"
        htmlFor={fileInputId}
      >
        <span className="sr-only">{fileLabel}</span>
        <input
          ref={fileInput}
          id={fileInputId}
          className="station-image-uploader__input"
          type="file"
          accept="image/*"
          tabIndex={-1}
          onChange={(event) => void handleFileChange(event)}
          aria-label={fileLabel}
        />
      </label>
      {preview && (
        <M3Button
          type="button"
          variant="outlined"
          disabled={busy}
          onClick={() => {
            onStagingPublicIdChange(null);
            setPreparedBlob(null);
          }}
        >
          {removeLabel}
        </M3Button>
      )}
      {busy && (
        <p role="status">
          {uploadingLabel} {progress ?? 0}%
        </p>
      )}
      <M3ModalDialog
        open={failure !== null}
        onClose={() => setFailure(null)}
        title={failureTitle}
        actions={
          <>
            <M3Button variant="outlined" onClick={() => setFailure(null)}>
              {closeLabel}
            </M3Button>
            <M3Button onClick={() => void retryUpload()}>{retryLabel}</M3Button>
          </>
        }
      >
        <p role="alert">
          {failure === "station.image.too_large"
            ? fileTooLarge
            : failure === "station.image.processing_failed"
              ? failureDescription
              : failure && failure.startsWith("errors.")
                ? translateError(failure)
                : failureDescription}
        </p>
      </M3ModalDialog>
    </div>
  );
}

export type CloudinaryNamedTransform =
  | "ballot_card_thumb"
  | "ballot_card_placeholder";

export type CloudinaryImageOptions = Readonly<{
  /**
   * Optional Cloudinary version segment. Accepts `123`, `"123"`, or `"v123"`.
   * Invalid values are ignored so the URL never contains an empty segment.
   */
  version?: number | string | null;
}>;

const CLOUDINARY_DELIVERY_HOST = "res.cloudinary.com";

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function normalizeVersion(
  version: number | string | null | undefined,
): string | null {
  if (version === null || version === undefined) return null;
  const digits = String(version).trim().replace(/^v/i, "");
  return /^\d+$/.test(digits) ? `v${digits}` : null;
}

/**
 * Accepts a Cloudinary public ID, or a full Cloudinary delivery URL, and
 * returns a slash-normalized public ID. Non-Cloudinary absolute URLs and
 * empty values return `null` so callers never emit an untransformed URL.
 */
function normalizePublicId(
  publicId: string | null | undefined,
): string | null {
  if (typeof publicId !== "string") return null;
  const trimmed = publicId.trim();
  if (!trimmed) return null;

  if (!/^https?:\/\//i.test(trimmed)) {
    const segments = trimmed
      .split("/")
      .filter((segment) => segment.length > 0);
    return segments.length > 0 ? segments.join("/") : null;
  }

  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    return null;
  }
  if (url.hostname !== CLOUDINARY_DELIVERY_HOST) return null;

  const segments = url.pathname
    .split("/")
    .filter((segment) => segment.length > 0)
    .map(safeDecode);
  const uploadIndex = segments.indexOf("upload");
  if (uploadIndex < 2 || segments[uploadIndex - 1] !== "image") {
    return null;
  }

  const remainder = segments.slice(uploadIndex + 1);
  // Drop an existing transformation segment (named `t_*` or raw `w_100,...`)
  // so the rebuilt URL is never double-transformed.
  while (remainder.length > 1 && /^[a-z]{1,4}_/i.test(remainder[0]!)) {
    remainder.shift();
  }
  // Drop a leading version segment; it is re-added only when explicitly passed.
  if (remainder.length > 1 && /^v\d+$/i.test(remainder[0]!)) {
    remainder.shift();
  }
  return remainder.length > 0 ? remainder.join("/") : null;
}

function encodePublicId(publicId: string): string {
  return publicId
    .split("/")
    .filter((segment) => segment.length > 0)
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

/**
 * Builds a Strict-Transformations-safe delivery URL:
 * `https://res.cloudinary.com/<cloud>/image/upload/t_<name>/[v<version>/]<publicId>`
 */
export function cloudinaryImageUrl(
  publicId: string | null | undefined,
  transform: CloudinaryNamedTransform,
  options: CloudinaryImageOptions = {},
): string {
  const cloudName = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME?.trim();
  if (!cloudName) return "";

  const normalized = normalizePublicId(publicId);
  if (!normalized) return "";

  const version = normalizeVersion(options.version);
  const path = [
    `t_${transform}`,
    ...(version ? [version] : []),
    encodePublicId(normalized),
  ].join("/");

  return `https://${CLOUDINARY_DELIVERY_HOST}/${encodeURIComponent(cloudName)}/image/upload/${path}`;
}

export function withCloudinaryCandidateTransform(
  publicId: string | null | undefined,
  width: number,
): string {
  void width;
  return cloudinaryImageUrl(publicId, "ballot_card_thumb");
}

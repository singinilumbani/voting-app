export type CloudinaryNamedTransform =
  | "ballot_card_thumb"
  | "ballot_card_placeholder";

export function cloudinaryImageUrl(
  publicId: string,
  transform: CloudinaryNamedTransform,
): string {
  const cloudName = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME;
  if (!cloudName) return "";
  return `https://res.cloudinary.com/${encodeURIComponent(cloudName)}/image/upload/${transform}/${publicId}`;
}

export function withCloudinaryCandidateTransform(
  publicId: string,
  width: number,
): string {
  void width;
  return cloudinaryImageUrl(publicId, "ballot_card_thumb");
}

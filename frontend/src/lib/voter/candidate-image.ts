type CandidateImageFields = Readonly<{
  cloudinaryPublicId?: string | null;
  cloudinary_public_id?: string | null;
  imageUrl?: string | null;
  picture?: string | null;
}>;

export function candidateImagePublicId(
  candidate: CandidateImageFields,
): string | null {
  return candidate.cloudinaryPublicId ?? candidate.cloudinary_public_id ?? null;
}

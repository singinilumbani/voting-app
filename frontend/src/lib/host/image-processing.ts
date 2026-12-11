export const MAX_ORIGINAL_IMAGE_BYTES = 15 * 1024 * 1024;

export async function prepareSquareImage(
  file: File,
  maxBytes = 2 * 1024 * 1024,
): Promise<Blob> {
  if (file.size > MAX_ORIGINAL_IMAGE_BYTES) {
    throw new Error("station.image.tooLarge");
  }

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error("station.image.processingFailed");
  }

  const side = Math.min(800, bitmap.width, bitmap.height);
  const cropSide = Math.min(bitmap.width, bitmap.height);
  const cropX = Math.floor((bitmap.width - cropSide) / 2);
  const cropY = Math.floor((bitmap.height - cropSide) / 2);
  const canvas = document.createElement("canvas");
  canvas.width = side;
  canvas.height = side;
  const context = canvas.getContext("2d");
  if (!context) {
    bitmap.close();
    throw new Error("station.image.processingFailed");
  }
  context.drawImage(bitmap, cropX, cropY, cropSide, cropSide, 0, 0, side, side);
  bitmap.close();

  const formats = ["image/webp", "image/jpeg"] as const;
  for (const type of formats) {
    for (let quality = 0.9; quality >= 0.1; quality -= 0.1) {
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, type, quality),
      );
      if (blob && blob.size <= maxBytes) return blob;
    }
  }
  throw new Error("station.image.tooLarge");
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") resolve(reader.result);
      else reject(new Error("station.image.processingFailed"));
    };
    reader.onerror = () => reject(new Error("station.image.processingFailed"));
    reader.readAsDataURL(blob);
  });
}

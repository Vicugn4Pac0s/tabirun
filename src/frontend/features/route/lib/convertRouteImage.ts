const MAX_SIDE = 1600;
const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

/** 縦横比を保って縮小し、5MB以下のWebPか、WebP出力に非対応ならJPEGを返す。 */
export async function convertRouteImage(file: File): Promise<Blob> {
  if (!ALLOWED_IMAGE_TYPES.has(file.type)) throw new Error("Unsupported image");

  const bitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));

    const context = canvas.getContext("2d");
    if (!context) throw new Error("Canvas unavailable");
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);

    let image = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/webp", 0.82),
    );
    if (image?.type !== "image/webp") {
      image = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, "image/jpeg", 0.85),
      );
      if (image?.type !== "image/jpeg") {
        throw new Error("JPEG conversion failed");
      }
    }
    if (image.size > MAX_BYTES) throw new Error("Converted image is too large");
    return image;
  } finally {
    bitmap.close();
  }
}

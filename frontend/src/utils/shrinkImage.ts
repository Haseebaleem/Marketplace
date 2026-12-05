/**
 * Downscales a photo in the browser before upload: at most `maxSide` pixels
 * on the long edge, re-encoded as WebP (JPEG where the browser can't encode
 * WebP). Phone photos drop from several MB to a few hundred KB, which keeps a
 * product upload under the 4.5 MB request limit of serverless hosts, and
 * makes uploads faster on mobile data. The server re-encodes anyway.
 * Returns the original file when shrinking isn't possible or doesn't help.
 */
export async function shrinkImage(file: File, maxSide = 1600, quality = 0.85): Promise<File> {
  if (typeof createImageBitmap !== "function") return file;
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    return file; // Not decodable here: let the server validate it.
  }
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const width = Math.round(bitmap.width * scale);
  const height = Math.round(bitmap.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    bitmap.close();
    return file;
  }
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  const encode = (type: string) => new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));
  let blob = await encode("image/webp");
  // Older Safari silently falls back to PNG, which is bigger: use JPEG then.
  if (!blob || blob.type !== "image/webp") blob = await encode("image/jpeg");
  if (!blob || blob.size >= file.size) return file;

  const ext = blob.type === "image/webp" ? "webp" : "jpg";
  const name = file.name.replace(/\.[^.]+$/, "") + `.${ext}`;
  return new File([blob], name, { type: blob.type, lastModified: file.lastModified });
}

import { randomUUID } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { del, put } from "@vercel/blob";
import sharp, { type Metadata } from "sharp";
import { ValidationError } from "./errors.js";

// UPLOADS_DIR lets tests (and deployments with a mounted volume) put files
// somewhere other than backend/uploads.
export const UPLOADS_ROOT = process.env.UPLOADS_DIR
  ? path.resolve(process.env.UPLOADS_DIR)
  : path.resolve(import.meta.dirname, "..", "..", "uploads");
export const PRODUCTS_DIR = path.join(UPLOADS_ROOT, "products");
export const LOGOS_DIR = path.join(UPLOADS_ROOT, "logos");

export const ALLOWED_FORMATS = new Set(["jpeg", "jpg", "png", "webp"]);

/**
 * Where uploads live. On Vercel the filesystem is read-only and per
 * instance, so files go to Vercel Blob (BLOB_READ_WRITE_TOKEN set). The
 * stored URL is the same either way ("/uploads/products/<id>.webp"): the
 * frontend prefixes it with NEXT_PUBLIC_BACKEND_URL, which is the API in
 * development and the Blob store's public URL on Vercel.
 */
export const usesBlobStorage = () => Boolean(process.env.BLOB_READ_WRITE_TOKEN);

export const ensureDirs = async (): Promise<void> => {
  if (usesBlobStorage()) return;
  await fs.mkdir(PRODUCTS_DIR, { recursive: true });
  await fs.mkdir(LOGOS_DIR, { recursive: true });
};

/** "/uploads/products/x.webp" -> path inside the uploads root, refusing anything that escapes it. */
const keyFor = (url: string) => {
  const key = url.replace(/^\/uploads\//, "");
  if (!key || key.startsWith("/") || key.split("/").includes("..")) {
    throw new Error("Refused an upload path outside the uploads directory");
  }
  return key;
};

const writeFile = async (url: string, data: Buffer) => {
  const key = keyFor(url);
  if (usesBlobStorage()) {
    await put(`uploads/${key}`, data, {
      access: "public",
      contentType: "image/webp",
      addRandomSuffix: false,
      allowOverwrite: false,
      // Names are random UUIDs and never reused: cache for a year.
      cacheControlMaxAge: 31_536_000,
    });
    return;
  }
  await fs.writeFile(path.join(UPLOADS_ROOT, key), data);
};

interface ProcessOptions {
  buffer: Buffer;
  outputDir: string;
  maxWidth: number;
  generateThumbnail?: boolean;
  thumbnailWidth?: number;
}

interface ProcessResult {
  url: string;
  thumbUrl: string | null;
}

const verifyImage = async (buffer: Buffer) => {
  let metadata: Metadata;
  try {
    metadata = await sharp(buffer).metadata();
  } catch {
    throw new ValidationError("Uploaded file is not a valid image");
  }
  if (!metadata.format || !ALLOWED_FORMATS.has(metadata.format)) {
    throw new ValidationError(
      `Unsupported image format${metadata.format ? `: ${metadata.format}` : ""}. Allowed: jpg, png, webp`,
    );
  }
  if (!metadata.width || !metadata.height) {
    throw new ValidationError("Image dimensions could not be determined");
  }
  return metadata;
};

export const thumbPathFor = (url: string): string => {
  const ext = path.extname(url);
  const base = url.slice(0, url.length - ext.length);
  return `${base}-thumb${ext}`;
};

/** Re-encodes an upload to WebP (and a thumbnail) and stores it. */
export const processImage = async ({
  buffer,
  outputDir,
  maxWidth,
  generateThumbnail = false,
  thumbnailWidth = 300,
}: ProcessOptions): Promise<ProcessResult> => {
  await verifyImage(buffer);

  const folder = path.relative(UPLOADS_ROOT, outputDir).split(path.sep).join("/");
  const url = `/uploads/${folder}/${randomUUID()}.webp`;

  const main = sharp(buffer)
    .rotate() // honor EXIF orientation
    .resize({ width: maxWidth, withoutEnlargement: true })
    .webp({ quality: 85 })
    .toBuffer();
  const thumb = generateThumbnail
    ? sharp(buffer).rotate().resize({ width: thumbnailWidth, withoutEnlargement: true }).webp({ quality: 80 }).toBuffer()
    : null;

  await writeFile(url, await main);
  const thumbUrl = thumb ? thumbPathFor(url) : null;
  if (thumb && thumbUrl) await writeFile(thumbUrl, await thumb);
  return { url, thumbUrl };
};

const removeFile = async (url: string) => {
  const key = keyFor(url);
  if (usesBlobStorage()) {
    await del(`uploads/${key}`);
    return;
  }
  try {
    await fs.unlink(path.join(UPLOADS_ROOT, key));
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code !== "ENOENT") throw err;
  }
};

/**
 * Given a stored URL (e.g. "/uploads/products/abc.webp"), delete the file
 * and its -thumb variant. Missing files are ignored.
 */
export const deleteImageFiles = async (url: string): Promise<void> => {
  await removeFile(url);
  await removeFile(thumbPathFor(url));
};

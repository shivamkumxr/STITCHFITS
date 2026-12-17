import { v2 as cloudinary } from "cloudinary";
import crypto from "crypto";
import { detectImageMimeFromBuffer } from "@/lib/vton/image-validation";

export const CLOUDINARY_FOLDERS = {
  PRODUCTS: "stitchfits/products",
  USER_UPLOADS: "stitchfits/user-uploads",
  TRY_ON_RESULTS: "stitchfits/try-on-results",
} as const;

export type CloudinaryFolder =
  (typeof CLOUDINARY_FOLDERS)[keyof typeof CLOUDINARY_FOLDERS];

export const ALLOWED_IMAGE_MIME_TYPES = [
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
] as const;

export const MAX_IMAGE_FILE_BYTES = 10 * 1024 * 1024; // 10MB

function cleanEnv(value?: string): string {
  return (value?.trim() || "").replace(/^["']|["']$/g, "").trim();
}

export function isCloudinaryConfigured(): boolean {
  const cloudName = cleanEnv(process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME);
  const apiKey = cleanEnv(process.env.CLOUDINARY_API_KEY);
  const apiSecret = cleanEnv(process.env.CLOUDINARY_API_SECRET);
  return Boolean(
    cloudName &&
      apiKey &&
      apiSecret &&
      !cloudName.includes("placeholder") &&
      !apiKey.includes("placeholder") &&
      !apiSecret.includes("placeholder")
  );
}

function configureCloudinary() {
  if (!isCloudinaryConfigured()) {
    throw new Error("Cloudinary server credentials are not configured.");
  }

  cloudinary.config({
    cloud_name: cleanEnv(process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME),
    api_key: cleanEnv(process.env.CLOUDINARY_API_KEY),
    api_secret: cleanEnv(process.env.CLOUDINARY_API_SECRET),
    secure: true,
  });

  return cloudinary;
}

export function generateUniquePublicId(prefix: string): string {
  const safePrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 48) || "asset";
  return `${safePrefix}_${Date.now()}_${crypto.randomBytes(6).toString("hex")}`;
}

export interface SignedUploadPayload {
  cloudName: string;
  apiKey: string;
  timestamp: number;
  signature: string;
  folder: string;
  publicId: string;
  deliveryType: "upload" | "authenticated";
  uploadUrl: string;
}

/**
 * Generates a server-signed Cloudinary upload payload.
 * Never exposes CLOUDINARY_API_SECRET to the client.
 */
export function createSignedUploadParams(options: {
  folder: CloudinaryFolder;
  ownerId?: string;
}): SignedUploadPayload {
  const sdk = configureCloudinary();
  const timestamp = Math.floor(Date.now() / 1000);
  const isPrivate = options.folder !== CLOUDINARY_FOLDERS.PRODUCTS;
  const deliveryType: "upload" | "authenticated" = isPrivate
    ? "authenticated"
    : "upload";

  const scopedFolder =
    isPrivate && options.ownerId
      ? `${options.folder}/${options.ownerId}`
      : options.folder;

  const publicId = generateUniquePublicId(isPrivate ? "vton" : "prod");

  const paramsToSign: Record<string, string | number> = {
    folder: scopedFolder,
    public_id: publicId,
    timestamp,
    type: deliveryType,
  };

  const signature = sdk.utils.api_sign_request(
    paramsToSign,
    process.env.CLOUDINARY_API_SECRET!.trim()
  );

  const cloudName = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME!.trim();

  return {
    cloudName,
    apiKey: process.env.CLOUDINARY_API_KEY!.trim(),
    timestamp,
    signature,
    folder: scopedFolder,
    publicId,
    deliveryType,
    uploadUrl: `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`,
  };
}

/**
 * Uploads a buffer or remote image URL from the server to Cloudinary.
 */
export async function uploadImageToCloudinary(options: {
  source: Buffer | string;
  folder: CloudinaryFolder;
  ownerId?: string;
  prefix?: string;
  mimeType?: string;
}): Promise<{ url: string; publicId: string; deliveryType: "upload" | "authenticated" }> {
  const sdk = configureCloudinary();
  const isPrivate = options.folder !== CLOUDINARY_FOLDERS.PRODUCTS;
  const deliveryType: "upload" | "authenticated" = isPrivate
    ? "authenticated"
    : "upload";

  const scopedFolder =
    isPrivate && options.ownerId
      ? `${options.folder}/${options.ownerId}`
      : options.folder;

  const publicId = generateUniquePublicId(options.prefix || (isPrivate ? "vton" : "prod"));

  let uploadSource: string;
  if (Buffer.isBuffer(options.source)) {
    const detectedMime =
      options.mimeType || detectImageMimeFromBuffer(options.source) || "image/png";
    uploadSource = `data:${detectedMime};base64,${options.source.toString("base64")}`;
  } else {
    uploadSource = options.source;
  }

  const result = await sdk.uploader.upload(uploadSource, {
    folder: scopedFolder,
    public_id: publicId,
    type: deliveryType,
    resource_type: "image",
    overwrite: false,
  });

  const url =
    deliveryType === "authenticated"
      ? getSignedPrivateImageUrl(result.public_id, 3600)
      : result.secure_url;

  return {
    url,
    publicId: result.public_id,
    deliveryType,
  };
}

/**
 * Generates a short-lived signed delivery URL for authenticated/private Cloudinary assets.
 */
export function getSignedPrivateImageUrl(
  publicId: string,
  expiresInSeconds = 3600
): string {
  const sdk = configureCloudinary();
  const expiresAt = Math.floor(Date.now() / 1000) + expiresInSeconds;

  return sdk.url(publicId, {
    type: "authenticated",
    resource_type: "image",
    sign_url: true,
    secure: true,
    expires_at: expiresAt,
  });
}

/**
 * Deletes an image asset from Cloudinary by publicId.
 */
export async function deleteCloudinaryAsset(
  publicId: string,
  deliveryType: "upload" | "authenticated" = "authenticated"
): Promise<{ deleted: boolean }> {
  if (!publicId || !isCloudinaryConfigured()) {
    return { deleted: false };
  }

  const sdk = configureCloudinary();
  const res = await sdk.uploader.destroy(publicId, {
    type: deliveryType,
    resource_type: "image",
    invalidate: true,
  });

  return { deleted: res?.result === "ok" || res?.result === "not found" };
}

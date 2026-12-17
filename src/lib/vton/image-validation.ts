export type SupportedImageMime = "image/jpeg" | "image/png" | "image/webp";

export interface ValidatedImageInfo {
  mimeType: SupportedImageMime;
  ext: "jpg" | "png" | "webp";
  width: number;
  height: number;
  byteLength: number;
}

export const VTON_MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10MB
export const VTON_MIN_DIMENSION = 256;
export const VTON_MAX_DIMENSION = 4096;

export function detectImageMimeFromBuffer(buf: Buffer): SupportedImageMime | null {
  if (buf.byteLength < 12) return null;

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return "image/png";
  }

  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return "image/jpeg";
  }

  // WEBP: "RIFF" .... "WEBP"
  if (
    buf.toString("ascii", 0, 4) === "RIFF" &&
    buf.toString("ascii", 8, 12) === "WEBP"
  ) {
    return "image/webp";
  }

  return null;
}

function parsePngDimensions(buf: Buffer): { width: number; height: number } | null {
  if (buf.byteLength < 24) return null;
  if (buf.toString("ascii", 12, 16) !== "IHDR") return null;
  return {
    width: buf.readUInt32BE(16),
    height: buf.readUInt32BE(20),
  };
}

function parseJpegDimensions(buf: Buffer): { width: number; height: number } | null {
  let offset = 2;
  while (offset + 4 < buf.byteLength) {
    if (buf[offset] !== 0xff) {
      offset += 1;
      continue;
    }
    const marker = buf[offset + 1];
    // Skip padding 0xFF bytes
    if (marker === 0xff) {
      offset += 1;
      continue;
    }
    // SOF0..SOF3, SOF5..SOF7, SOF9..SOF11, SOF13..SOF15
    const isSof =
      (marker >= 0xc0 && marker <= 0xc3) ||
      (marker >= 0xc5 && marker <= 0xc7) ||
      (marker >= 0xc9 && marker <= 0xcb) ||
      (marker >= 0xcd && marker <= 0xcf);

    if (isSof && offset + 8 < buf.byteLength) {
      const height = buf.readUInt16BE(offset + 5);
      const width = buf.readUInt16BE(offset + 7);
      return { width, height };
    }

    // Standalone markers without length
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd9)) {
      offset += 2;
      continue;
    }

    if (offset + 3 >= buf.byteLength) break;
    const segmentLen = buf.readUInt16BE(offset + 2);
    if (segmentLen < 2) break;
    offset += 2 + segmentLen;
  }
  return null;
}

function parseWebpDimensions(buf: Buffer): { width: number; height: number } | null {
  if (buf.byteLength < 30) return null;
  const chunkHeader = buf.toString("ascii", 12, 16);

  if (chunkHeader === "VP8X" && buf.byteLength >= 30) {
    const widthMinus1 = buf[24] | (buf[25] << 8) | (buf[26] << 16);
    const heightMinus1 = buf[27] | (buf[28] << 8) | (buf[29] << 16);
    return { width: widthMinus1 + 1, height: heightMinus1 + 1 };
  }

  if (chunkHeader === "VP8 " && buf.byteLength >= 30) {
    // Keyframe start code 9D 01 2A at offset 23..25
    if (buf[23] === 0x9d && buf[24] === 0x01 && buf[25] === 0x2a) {
      const width = buf.readUInt16LE(26) & 0x3fff;
      const height = buf.readUInt16LE(28) & 0x3fff;
      return { width, height };
    }
  }

  if (chunkHeader === "VP8L" && buf.byteLength >= 25) {
    const b0 = buf[21];
    const b1 = buf[22];
    const b2 = buf[23];
    const b3 = buf[24];
    const bits = b0 | (b1 << 8) | (b2 << 16) | (b3 << 24);
    const width = (bits & 0x3fff) + 1;
    const height = ((bits >> 14) & 0x3fff) + 1;
    return { width, height };
  }

  return null;
}

export function getImageDimensions(
  buf: Buffer,
  mimeType: SupportedImageMime
): { width: number; height: number } | null {
  if (mimeType === "image/png") return parsePngDimensions(buf);
  if (mimeType === "image/jpeg") return parseJpegDimensions(buf);
  if (mimeType === "image/webp") return parseWebpDimensions(buf);
  return null;
}

/**
 * Validates binary magic bytes, file size, and pixel dimensions on uploaded/fetched buffers.
 */
export function validateImageBuffer(
  buf: Buffer,
  options: { requireDimensions?: boolean; minDimension?: number } = {}
):
  | { ok: true; info: ValidatedImageInfo }
  | { ok: false; status: number; error: string } {
  if (buf.byteLength === 0) {
    return { ok: false, status: 400, error: "Uploaded image is empty." };
  }
  if (buf.byteLength > VTON_MAX_IMAGE_BYTES) {
    return { ok: false, status: 413, error: "Image exceeds the 10MB maximum upload limit." };
  }

  const mimeType = detectImageMimeFromBuffer(buf);
  if (!mimeType) {
    return {
      ok: false,
      status: 400,
      error: "Invalid image binary signature. Only JPG, PNG, and WEBP images are supported.",
    };
  }

  const dims = getImageDimensions(buf, mimeType);
  const minDim = options.minDimension ?? VTON_MIN_DIMENSION;

  if (options.requireDimensions && !dims) {
    return {
      ok: false,
      status: 400,
      error: "Could not verify image dimensions. Please upload a standard JPG, PNG, or WEBP photo.",
    };
  }

  if (dims) {
    if (dims.width < minDim || dims.height < minDim) {
      return {
        ok: false,
        status: 400,
        error: `Image resolution (${dims.width}×${dims.height}px) is too small. Minimum required is ${minDim}×${minDim}px.`,
      };
    }
    if (dims.width > VTON_MAX_DIMENSION || dims.height > VTON_MAX_DIMENSION) {
      return {
        ok: false,
        status: 400,
        error: `Image resolution (${dims.width}×${dims.height}px) exceeds maximum ${VTON_MAX_DIMENSION}×${VTON_MAX_DIMENSION}px.`,
      };
    }
  }

  const ext = mimeType === "image/png" ? "png" : mimeType === "image/webp" ? "webp" : "jpg";
  return {
    ok: true,
    info: {
      mimeType,
      ext,
      width: dims?.width ?? 0,
      height: dims?.height ?? 0,
      byteLength: buf.byteLength,
    },
  };
}

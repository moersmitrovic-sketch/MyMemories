/**
 * Local image import. Photos are decoded by the browser and re-encoded through a canvas.
 * Re-encoding removes all embedded metadata (EXIF, GPS position, camera data).
 * Nothing is ever uploaded.
 */
import type { AppSettings, PhotoMeta } from '@/domain/types';

export const THUMBNAIL_MAX_DIMENSION = 480;
const THUMBNAIL_QUALITY = 0.8;
/** Hard upper bound even when compression is disabled (protects memory on the iPhone). */
const ABSOLUTE_MAX_DIMENSION = 4096;

export class ImageImportError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ImageImportError';
  }
}

export interface ProcessedImage {
  meta: PhotoMeta;
  data: ArrayBuffer;
  thumbnail: ArrayBuffer;
}

/** Scales (width, height) proportionally so that the longer side is at most `max`. Never upscales. */
export function fitWithin(width: number, height: number, max: number): { width: number; height: number } {
  const longest = Math.max(width, height);
  if (longest <= max || longest === 0) return { width, height };
  const scale = max / longest;
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

/** Only raster photos are accepted. SVG and other formats are rejected (see AGENTS.md). */
export function assertSupportedImage(file: Pick<File, 'type' | 'name'>): void {
  const type = file.type.toLowerCase();
  const isHeic = /\.(heic|heif)$/i.test(file.name);
  if (type === 'image/svg+xml' || (!type.startsWith('image/') && !isHeic)) {
    throw new ImageImportError('Diese Datei ist kein unterstütztes Foto. Bitte JPEG, PNG, HEIC oder WebP wählen.');
  }
}

type Drawable = ImageBitmap | HTMLImageElement;

async function decode(file: File): Promise<Drawable> {
  if (typeof createImageBitmap === 'function') {
    try {
      return await createImageBitmap(file, { imageOrientation: 'from-image' });
    } catch {
      /* fall back to <img>, e.g. for HEIC in older Safari versions */
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.decoding = 'async';
    img.src = url;
    await img.decode();
    return img;
  } catch {
    throw new ImageImportError('Das Foto konnte nicht gelesen werden.');
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function encode(source: Drawable, width: number, height: number, quality: number): Promise<ArrayBuffer> {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) throw new ImageImportError('Bildverarbeitung wird von diesem Browser nicht unterstützt.');
  // JPEG has no transparency – use white instead of black behind transparent PNGs.
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, width, height);
  context.imageSmoothingQuality = 'high';
  context.drawImage(source, 0, 0, width, height);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
  canvas.width = 0;
  canvas.height = 0;
  if (!blob) throw new ImageImportError('Das Foto konnte nicht gespeichert werden.');
  return blob.arrayBuffer();
}

/** Decodes, optionally downsizes and re-encodes a photo; also creates a thumbnail. */
export async function processImage(
  file: File,
  settings: Pick<AppSettings, 'imageCompression' | 'stripImageMetadata'>,
): Promise<ProcessedImage> {
  assertSupportedImage(file);
  const source = await decode(file);
  try {
    const originalWidth = 'naturalWidth' in source ? source.naturalWidth : source.width;
    const originalHeight = 'naturalHeight' in source ? source.naturalHeight : source.height;
    const { enabled, maxDimension, quality } = settings.imageCompression;
    const limit = Math.min(enabled ? maxDimension : ABSOLUTE_MAX_DIMENSION, ABSOLUTE_MAX_DIMENSION);
    const size = fitWithin(originalWidth, originalHeight, limit);
    const thumbSize = fitWithin(originalWidth, originalHeight, THUMBNAIL_MAX_DIMENSION);

    const keepOriginal =
      !settings.stripImageMetadata && !enabled && size.width === originalWidth && /^image\/(jpeg|png|webp)$/.test(file.type);
    const data = keepOriginal ? await file.arrayBuffer() : await encode(source, size.width, size.height, enabled ? quality : 0.95);
    const thumbnail = await encode(source, thumbSize.width, thumbSize.height, THUMBNAIL_QUALITY);

    return {
      data,
      thumbnail,
      meta: {
        mimeType: keepOriginal ? file.type : 'image/jpeg',
        width: size.width,
        height: size.height,
        byteSize: data.byteLength,
        caption: '',
      },
    };
  } finally {
    if ('close' in source) source.close();
  }
}

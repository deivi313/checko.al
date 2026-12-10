import 'server-only';
import crypto from 'node:crypto';
import { env } from '@/lib/env';

export const PRODUCT_FOLDER = 'shop/products';
export const BRAND_FOLDER = 'shop/brands';
type UploadFolder = typeof PRODUCT_FOLDER | typeof BRAND_FOLDER;
const ALLOWED_FORMATS = 'jpg,jpeg,png,webp';

export function cloudinaryConfigured(): boolean {
  const e = env();
  return Boolean(e.CLOUDINARY_CLOUD_NAME && e.CLOUDINARY_API_KEY && e.CLOUDINARY_API_SECRET);
}

const sign = (params: Record<string, string | number>, secret: string) =>
  crypto
    .createHash('sha1')
    .update(
      Object.keys(params).sort().map((k) => `${k}=${params[k]}`).join('&') + secret,
    )
    .digest('hex');

/** Creates the Cloudinary signature used by the server-side upload route. */
export function createUploadSignature(folder: UploadFolder = PRODUCT_FOLDER) {
  const e = env();
  if (!cloudinaryConfigured()) throw new Error('Cloudinary is not configured');
  const timestamp = Math.floor(Date.now() / 1000);
  const params = { allowed_formats: ALLOWED_FORMATS, folder, timestamp };
  return {
    cloudName: e.CLOUDINARY_CLOUD_NAME!,
    apiKey: e.CLOUDINARY_API_KEY!,
    timestamp,
    folder,
    allowedFormats: ALLOWED_FORMATS,
    signature: sign(params, e.CLOUDINARY_API_SECRET!),
  };
}

/** The browser sends us a URL after uploading; only accept URLs that really point to OUR Cloudinary folder. */
export function isTrustedImage(url: string, publicId: string, folder: UploadFolder = PRODUCT_FOLDER): boolean {
  const cloud = env().CLOUDINARY_CLOUD_NAME;
  if (!cloud) return false;
  return (
    url.startsWith(`https://res.cloudinary.com/${cloud}/image/upload/`) &&
    publicId.startsWith(`${folder}/`) &&
    /^[A-Za-z0-9_\-/]+$/.test(publicId) &&
    url.includes(publicId)
  );
}

/** Best-effort cleanup of an image that is no longer used. Never throws. */
export async function deleteCloudinaryImage(publicId: string | null | undefined): Promise<void> {
  if (!publicId || !cloudinaryConfigured()) return;
  try {
    const e = env();
    const timestamp = Math.floor(Date.now() / 1000);
    const body = new URLSearchParams({
      public_id: publicId,
      timestamp: String(timestamp),
      api_key: e.CLOUDINARY_API_KEY!,
      signature: sign({ public_id: publicId, timestamp }, e.CLOUDINARY_API_SECRET!),
    });
    await fetch(`https://api.cloudinary.com/v1_1/${e.CLOUDINARY_CLOUD_NAME}/image/destroy`, { method: 'POST', body });
  } catch (err) {
    console.error('[cloudinary] delete failed', err);
  }
}

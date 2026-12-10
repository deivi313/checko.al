import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth/dal';
import { BRAND_FOLDER, cloudinaryConfigured, createUploadSignature, PRODUCT_FOLDER } from '@/lib/cloudinary';
import { isSameOrigin } from '@/lib/security/origin';
import { rateLimit } from '@/lib/security/rate-limit';

export const dynamic = 'force-dynamic';
const noStore = { 'Cache-Control': 'no-store' };
const MAX_FILE_BYTES = 5 * 1024 * 1024;
const MAX_REQUEST_BYTES = MAX_FILE_BYTES + 64 * 1024;
const allowedTypes = new Set(['image/jpeg', 'image/png', 'image/webp']);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

/** Admin-only. Proxies a size-limited upload so browsers don't need direct Cloudinary network access. */
export async function POST(request: Request) {
  if (!isSameOrigin(request.headers)) return NextResponse.json({ error: 'Forbidden' }, { status: 403, headers: noStore });

  const user = await getCurrentUser(); // role re-read from MySQL
  if (!user || user.role !== 'admin') return NextResponse.json({ error: 'Forbidden' }, { status: 403, headers: noStore });

  const type = new URL(request.url).searchParams.get('type') ?? 'product';
  if (type !== 'product' && type !== 'brand') return NextResponse.json({ error: 'Invalid upload type' }, { status: 400, headers: noStore });

  const limited = await rateLimit('cloudinary-upload', String(user.id), { limit: 60, windowSec: 3600 });
  if (!limited.ok) return NextResponse.json({ error: 'Too many requests' }, { status: 429, headers: { ...noStore, 'Retry-After': String(limited.retryAfterSec) } });

  if (!cloudinaryConfigured()) return NextResponse.json({ error: 'Cloudinary is not configured' }, { status: 503, headers: noStore });
  const contentLength = request.headers.get('content-length');
  if (contentLength && Number(contentLength) > MAX_REQUEST_BYTES) {
    return NextResponse.json({ error: 'The image must be smaller than 5 MB.' }, { status: 413, headers: noStore });
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ error: 'Invalid image upload request.' }, { status: 400, headers: noStore });
  }
  const file = form.get('file');
  if (!(file instanceof File)) return NextResponse.json({ error: 'Choose an image to upload.' }, { status: 400, headers: noStore });
  if (!allowedTypes.has(file.type)) return NextResponse.json({ error: 'Use a JPG, PNG or WebP image.' }, { status: 400, headers: noStore });
  if (file.size > MAX_FILE_BYTES) return NextResponse.json({ error: 'The image must be smaller than 5 MB.' }, { status: 413, headers: noStore });

  const folder = type === 'brand' ? BRAND_FOLDER : PRODUCT_FOLDER;
  const signature = createUploadSignature(folder);
  const body = new FormData();
  body.append('file', file, file.name);
  body.append('api_key', signature.apiKey);
  body.append('timestamp', String(signature.timestamp));
  body.append('signature', signature.signature);
  body.append('folder', signature.folder);
  body.append('allowed_formats', signature.allowedFormats);

  let response: Response;
  try {
    response = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(signature.cloudName)}/image/upload`, {
      method: 'POST',
      body,
      signal: AbortSignal.timeout(45_000),
    });
  } catch (error) {
    console.error('[cloudinary] server upload failed:', error instanceof Error ? error.message : error);
    return NextResponse.json({ error: 'The server could not reach Cloudinary. Try again later.' }, { status: 502, headers: noStore });
  }

  const contentType = response.headers.get('content-type') ?? '';
  const responseText = await response.text();
  let data: unknown;
  try {
    data = JSON.parse(responseText);
  } catch (error) {
    console.error('[cloudinary] non-JSON upload response:', {
      status: response.status,
      contentType,
      error: error instanceof Error ? error.message : error,
    });
    const message = response.status === 404 && contentType.includes('text/html')
      ? 'Cloudinary could not find this cloud account. Verify CLOUDINARY_CLOUD_NAME is the exact Cloud name shown in the Cloudinary Console, and that the API key and secret belong to that account.'
      : `Cloudinary returned a non-JSON response (HTTP ${response.status}).`;
    return NextResponse.json({ error: message }, { status: 502, headers: noStore });
  }
  if (!isRecord(data)) return NextResponse.json({ error: 'Cloudinary returned an invalid response.' }, { status: 502, headers: noStore });

  const secureUrl = data.secure_url;
  const publicId = data.public_id;
  if (!response.ok || typeof secureUrl !== 'string' || typeof publicId !== 'string') {
    const error = isRecord(data.error) && typeof data.error.message === 'string'
      ? data.error.message
      : 'Cloudinary rejected the upload.';
    return NextResponse.json({ error }, { status: 502, headers: noStore });
  }

  return NextResponse.json({ secure_url: secureUrl, public_id: publicId }, { headers: noStore });
}

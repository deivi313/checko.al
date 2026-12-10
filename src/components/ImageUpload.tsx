'use client';

import { useId, useRef, useState } from 'react';
import Image from 'next/image';

const MAX_BYTES = 5 * 1024 * 1024;
const PRODUCT_MAX_DIMENSION = 1600;
const BRAND_MAX_DIMENSION = 512;

async function optimizeImage(file: File, kind: 'product' | 'brand'): Promise<File> {
  const image = await createImageBitmap(file);
  try {
    const maxDimension = kind === 'brand' ? BRAND_MAX_DIMENSION : PRODUCT_MAX_DIMENSION;
    const scale = Math.min(1, maxDimension / Math.max(image.width, image.height));
    const width = Math.max(1, Math.round(image.width * scale));
    const height = Math.max(1, Math.round(image.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Could not optimize this image.');
    context.imageSmoothingQuality = 'high';
    context.drawImage(image, 0, 0, width, height);

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (result) => result ? resolve(result) : reject(new Error('Could not optimize this image.')),
        'image/webp',
        kind === 'brand' ? 0.88 : 0.84,
      );
    });
    const name = file.name.replace(/\.[^.]+$/, '') || 'image';
    return new File([blob], `${name}.webp`, { type: 'image/webp', lastModified: file.lastModified });
  } finally {
    image.close();
  }
}

/** Uploads through the same-origin admin endpoint; the API secret stays on the server. */
export function ImageUpload({ initialUrl = '', initialPublicId = '', kind = 'product', fit = 'cover' }: {
  initialUrl?: string; initialPublicId?: string; kind?: 'product' | 'brand'; fit?: 'cover' | 'contain';
}) {
  const id = useId();
  const fileInput = useRef<HTMLInputElement>(null);
  const [url, setUrl] = useState(initialUrl);
  const [publicId, setPublicId] = useState(initialPublicId);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function onFile(file: File | undefined) {
    if (!file) return;
    setError('');
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) return setError('Use a JPG, PNG or WebP image.');
    if (file.size > MAX_BYTES) return setError('The image must be smaller than 5 MB.');
    setBusy(true);
    let stage = 'optimizing the image';
    try {
      const optimizedFile = await optimizeImage(file, kind);
      if (optimizedFile.size > MAX_BYTES) throw new Error('The optimized image must be smaller than 5 MB.');
      const uploadUrl = kind === 'brand' ? '/api/admin/cloudinary-upload?type=brand' : '/api/admin/cloudinary-upload';
      const body = new FormData();
      body.append('file', optimizedFile);
      stage = 'uploading the image to the site';
      const up = await fetch(uploadUrl, { method: 'POST', body });
      const data = await up.json();
      if (!up.ok || !data.secure_url) {
        const message = data?.error?.message;
        if (typeof message === 'string' && /invalid_cloud_name/i.test(message)) {
          throw new Error('Cloudinary rejected the cloud name. Set CLOUDINARY_CLOUD_NAME to the exact Cloud name shown in your Cloudinary dashboard.');
        }
        throw new Error(typeof data?.error === 'string' ? data.error : typeof message === 'string' ? message : 'Upload failed.');
      }
      setUrl(data.secure_url);
      setPublicId(data.public_id);
    } catch (e) {
      const message = e instanceof Error ? e.message : 'Upload failed.';
      setError(message === 'Failed to fetch'
        ? `Network request failed while ${stage}. Check your connection and try again.`
        : message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <label htmlFor={id} className="label">Image</label>
      <input type="hidden" name="imageUrl" value={url} />
      <input type="hidden" name="imagePublicId" value={publicId} />
      <div className="flex items-start gap-4">
        <div className="flex h-24 w-24 shrink-0 items-center justify-center border border-black bg-neutral-100 text-xs text-neutral-500">
          {url ? <Image src={url} alt="" width={96} height={96} sizes="96px" quality={75} className={`h-full w-full ${fit === 'contain' ? 'object-contain' : 'object-cover'}`} /> : 'No image'}
        </div>
        <div className="space-y-2">
          <input ref={fileInput} id={id} type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={(e) => { void onFile(e.target.files?.[0]); e.currentTarget.value = ''; }} className="sr-only" />
          <button type="button" className="btn-outline btn-sm" disabled={busy} onClick={() => fileInput.current?.click()}>{busy ? 'Uploading…' : 'Upload picture'}</button>
          <p className="text-xs text-neutral-600">Images are resized and optimized as WebP before upload.</p>
          {url && !busy && <button type="button" className="btn-outline btn-sm" onClick={() => { setUrl(''); setPublicId(''); }}>Remove image</button>}
          {error && <p role="alert" className="text-xs font-semibold">{error}</p>}
        </div>
      </div>
    </div>
  );
}

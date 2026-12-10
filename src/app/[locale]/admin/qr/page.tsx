import QRCode from 'qrcode';
import { requireAdmin } from '@/lib/auth/dal';
import { SITE_URL } from '@/lib/seo';

export default async function AdminQr() {
  await requireAdmin();
  const target = `${SITE_URL}/`;
  const png = await QRCode.toDataURL(target, { errorCorrectionLevel: 'H', margin: 2, width: 768 });
  const svg = await QRCode.toString(target, { errorCorrectionLevel: 'H', margin: 2, type: 'svg' });
  const svgHref = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  const local = /localhost|127\.0\.0\.1/.test(SITE_URL);
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">QR code</h1>
      <p className="text-sm">Anyone who scans this code opens <b>{target}</b> in their browser. Print it on receipts, flyers, the shop door…</p>
      {local && <p role="alert" className="alert alert-error">NEXT_PUBLIC_SITE_URL is still a local address. Set your real domain in the environment variables and redeploy, otherwise the QR code will not work for other people.</p>}
      <div className="card inline-block p-4">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={png} alt={`QR code for ${target}`} width={320} height={320} />
      </div>
      <div className="flex gap-3">
        <a href={png} download="qr-code.png" className="btn">Download PNG</a>
        <a href={svgHref} download="qr-code.svg" className="btn-outline">Download SVG</a>
      </div>
    </div>
  );
}

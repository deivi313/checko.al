// Generates public/qr-code.png and public/qr-code.svg pointing at your site.
// Usage: npm run qr            (uses NEXT_PUBLIC_SITE_URL)
//        npm run qr -- https://www.your-domain.com
import QRCode from 'qrcode';
import fs from 'node:fs/promises';

const url = (process.argv[2] || process.env.NEXT_PUBLIC_SITE_URL || '').replace(/\/$/, '');
if (!/^https?:\/\//.test(url)) {
  console.error('Provide your site URL: npm run qr -- https://your-domain.com');
  process.exit(1);
}
await fs.mkdir('public', { recursive: true });
const opts = { errorCorrectionLevel: 'H', margin: 2, color: { dark: '#000000', light: '#ffffff' } };
await QRCode.toFile('public/qr-code.png', url + '/', { ...opts, width: 1024 });
await fs.writeFile('public/qr-code.svg', await QRCode.toString(url + '/', { ...opts, type: 'svg' }));
console.log('QR codes written to public/qr-code.png and public/qr-code.svg ->', url + '/');

import type { MetadataRoute } from 'next';
import { SITE_NAME } from '@/lib/seo';

// Web App Manifest: lets people "Install" / "Add to Home Screen". It opens the website in an app-like window.
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: SITE_NAME,
    short_name: SITE_NAME.slice(0, 12),
    description: `${SITE_NAME} – online drinks & supplies`,
    start_url: '/',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#EAF4FB',
    theme_color: '#0B4A6F',
    categories: ['shopping', 'food'],
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}

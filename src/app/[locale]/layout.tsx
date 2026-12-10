import type { Metadata, Viewport } from 'next';
import { notFound } from 'next/navigation';
import { NextIntlClientProvider, hasLocale } from 'next-intl';
import { getMessages, getTranslations, setRequestLocale } from 'next-intl/server';
import { routing, type AppLocale } from '@/i18n/routing';
import { getCurrentUser } from '@/lib/auth/dal';
import { SITE_NAME, SITE_URL, absoluteUrl } from '@/lib/seo';
import { Footer } from '@/components/Footer';
import { Providers } from '@/components/Providers';
import { ProgressBar } from '@/components/ProgressBar';
import { PwaRegister } from '@/components/PwaRegister';
import { SiteHeader } from '@/components/SiteHeader';
import '../globals.css';

// Pages read the session cookie and live stock, so nothing here may be prerendered at build time (no DB at build).
export const dynamic = 'force-dynamic';

export const viewport: Viewport = { themeColor: '#0B4A6F', width: 'device-width', initialScale: 1 };

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const t = await getTranslations({ locale, namespace: 'meta' });
  return {
    metadataBase: new URL(SITE_URL),
    applicationName: SITE_NAME,
    title: { default: t('title', { site: SITE_NAME }), template: `%s | ${SITE_NAME}` },
    description: t('description'),
    icons: { icon: '/favicon.png', apple: '/icons/apple-touch-icon.png' },
    appleWebApp: { capable: true, title: SITE_NAME, statusBarStyle: 'black-translucent' },
    openGraph: { type: 'website', siteName: SITE_NAME, locale, url: absoluteUrl(locale as AppLocale) },
    formatDetection: { telephone: false },
  };
}

export default async function LocaleLayout({ children, params }: { children: React.ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const t = await getTranslations('nav');
  const [user, messages] = await Promise.all([getCurrentUser(), getMessages()]);

  return (
    <html lang={locale} data-scroll-behavior="smooth">
      <body className="flex min-h-screen flex-col">
        <NextIntlClientProvider locale={locale} messages={messages}>
          <Providers>
            <ProgressBar />
            <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-300 focus:bg-black focus:px-3 focus:py-2 focus:text-white">{t('skip')}</a>
            <SiteHeader user={user ? { name: user.name, role: user.role } : null} />
            <main id="main" className="flex-1">{children}</main>
            <Footer />
          </Providers>
        </NextIntlClientProvider>
        <PwaRegister />
      </body>
    </html>
  );
}

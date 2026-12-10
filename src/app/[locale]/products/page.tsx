import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { hasLocale } from 'next-intl';
import { getTranslations } from 'next-intl/server';
import { routing, type AppLocale } from '@/i18n/routing';
import { absoluteUrl, languageAlternates } from '@/lib/seo';
import { ProductListing, type SearchParams } from '@/components/ProductListing';

type Props = { params: Promise<{ locale: string }>; searchParams: Promise<SearchParams> };

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { locale } = await params;
  const sp = await searchParams;
  const t = await getTranslations({ locale, namespace: 'shop' });
  const filtered = Object.keys(sp).length > 0; // filtered/sorted/paginated views are not indexed; the base listing is
  return {
    title: t('title'),
    description: t('metaDescription'),
    alternates: { canonical: absoluteUrl(locale as AppLocale, '/products'), languages: languageAlternates(Object.fromEntries(routing.locales.map((l) => [l, '/products']))) },
    robots: filtered ? { index: false, follow: true } : undefined,
  };
}

export default async function ProductsPage({ params, searchParams }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  const t = await getTranslations('shop');
  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <h1 className="mb-6 text-2xl font-bold">{t('title')}</h1>
      <ProductListing locale={locale} basePath="/products" sp={await searchParams} pageSize={16} showWeeklyDealsSection />
    </div>
  );
}
